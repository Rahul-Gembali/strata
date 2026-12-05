import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'
import { analyzeSignalWithAI } from './gemini.ts'
import { getSurgePreset } from './surgePresets.ts'
import {
  checkCompounding,
  computeScoreBreakdown,
  countScopedBurst,
  distanceMeters,
  evaluateTrust,
  type IncidentRow,
  type RecentReportRow,
  type RiskZoneRow,
} from './triage.ts'

const MAX_BODY_BYTES = 16_384
const MAX_RATE_KEYS = 500
const RATE_WINDOW_MS = 60_000
const rateMap = new Map<string, number[]>()

function getCorsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') || '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}

function extractClientIp(req: Request): string {
  const cfIp = req.headers.get('cf-connecting-ip')
  const realIp = req.headers.get('x-real-ip')
  const xffParts = (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const raw = cfIp || realIp || xffParts[xffParts.length - 1] || 'unknown'
  return raw.replace(/[^a-zA-Z0-9.:_-]/g, '').slice(0, 64) || 'unknown'
}

function isRateLimited(ip: string): boolean {
  const now = Date.now()
  for (const [key, stamps] of rateMap.entries()) {
    const fresh = stamps.filter((ts) => now - ts < RATE_WINDOW_MS)
    if (fresh.length === 0) rateMap.delete(key)
    else rateMap.set(key, fresh)
  }

  const recent = rateMap.get(ip) ?? []
  if (recent.length >= 40) return true

  if (!rateMap.has(ip) && rateMap.size >= MAX_RATE_KEYS) {
    const oldestKey = rateMap.keys().next().value
    if (oldestKey !== undefined) rateMap.delete(oldestKey)
  }
  rateMap.set(ip, [...recent, now])
  return false
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: getCorsHeaders() })
  if (req.method !== 'POST') return jsonResponse({ ok: false, error: 'Method not allowed' }, 405)

  if (isRateLimited(extractClientIp(req))) {
    return jsonResponse({ ok: false, error: 'Rate limit exceeded (40 req/min)' }, 429)
  }

  try {
    const rawBody = await req.text()
    if (new TextEncoder().encode(rawBody).length > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'Payload too large (max 16 KB)' }, 413)
    }

    let body: Record<string, unknown>
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400)
    }

    let text_body = ''
    let reporter_name = ''
    let source_channel: 'citizen_web' | 'social_feed' | 'iot_sim' | 'helpline' = 'citizen_web'
    let actor_role: 'ai_triage' | 'simulator' = 'ai_triage'
    let lat = 0
    let lng = 0
    let media_url: string | null = null
    let media_hash: string | null = null
    let claimed_timestamp: string | undefined

    if (body.surge_event_id !== undefined && body.surge_event_id !== null) {
      const preset = getSurgePreset(Number(body.surge_event_id))
      if (!preset) return jsonResponse({ ok: false, error: 'Invalid surge_event_id' }, 400)
      ({ text_body, reporter_name, source_channel, actor_role, lat, lng, media_hash, claimed_timestamp } = preset)
    } else {
      text_body = typeof body.text_body === 'string' ? body.text_body.trim() : ''
      reporter_name = typeof body.reporter_name === 'string' ? body.reporter_name.trim() : ''
      lat = Number(body.lat)
      lng = Number(body.lng)
      media_url = typeof body.media_url === 'string' && body.media_url.trim() ? body.media_url.trim() : null
      media_hash = typeof body.media_hash === 'string' && body.media_hash.trim() ? body.media_hash.trim() : null

      if (
        !text_body || text_body.length > 1000 ||
        !reporter_name || reporter_name.length > 80 ||
        (media_url !== null && media_url.length > 500) ||
        (media_hash !== null && media_hash.length > 128) ||
        !Number.isFinite(lat) || lat < -90 || lat > 90 ||
        !Number.isFinite(lng) || lng < -180 || lng > 180
      ) {
        return jsonResponse({ ok: false, error: 'Invalid signal payload' }, 400)
      }

      if (typeof body.claimed_timestamp === 'string' && body.claimed_timestamp.trim()) {
        const parsedTs = Date.parse(body.claimed_timestamp)
        if (!Number.isFinite(parsedTs) || parsedTs > Date.now() + 5 * 60_000) {
          return jsonResponse({ ok: false, error: 'Invalid claimed_timestamp' }, 400)
        }
        claimed_timestamp = body.claimed_timestamp
      }
    }

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const cutoff60s = new Date(Date.now() - 60_000).toISOString()

    const [zonesRes, hashRes, burstRes] = await Promise.all([
      supabase.from('risk_zones').select('*'),
      media_hash
        ? supabase.from('raw_reports').select('id').eq('media_hash', media_hash).limit(1)
        : Promise.resolve({ data: [], error: null }),
      supabase.from('raw_reports').select('id, reporter_name, text_body, lat, lng, created_at').gte('created_at', cutoff60s).limit(200),
    ])
    if (zonesRes.error || hashRes.error || burstRes.error) {
      throw new Error((zonesRes.error ?? hashRes.error ?? burstRes.error)!.message)
    }

    const zones = (zonesRes.data ?? []) as RiskZoneRow[]
    const hasExistingMediaHash = (hashRes.data?.length ?? 0) > 0
    const recentBurstCount = countScopedBurst({
      lat,
      lng,
      reporter_name,
      text_body,
      recentReports: (burstRes.data ?? []) as RecentReportRow[],
    })

    const ai = await analyzeSignalWithAI({ text_body, source_channel, reporter_name, lat, lng, claimed_timestamp })

    // Fetch active incidents AFTER AI extraction to eliminate stale snapshot race
    const { data: activeData, error: activeErr } = await supabase
      .from('incidents')
      .select('*')
      .neq('status', 'resolved')
      .eq('is_compounded', false)
    if (activeErr) throw new Error(activeErr.message)

    const activeIncidents = (activeData ?? []) as IncidentRow[]
    const cutoff45mMs = Date.now() - 45 * 60_000
    const clusterCandidate = activeIncidents.find(
      (inc) =>
        inc.hazard_type === ai.hazard_type &&
        Date.parse(inc.created_at) >= cutoff45mMs &&
        distanceMeters(lat, lng, inc.lat, inc.lng) <= 250,
    )

    const trust = evaluateTrust({
      lat,
      lng,
      source_channel,
      claimed_timestamp,
      hasExistingMediaHash,
      recentBurstCount,
      willCluster: Boolean(clusterCandidate),
      ai,
      zones,
    })

    const isFlagged = trust.trust_status.startsWith('flagged_')

    // Quarantine isolation: unclustered flagged signals never create open incidents
    if (isFlagged && !clusterCandidate) {
      const { data: rawReport, error: repErr } = await supabase
        .from('raw_reports')
        .insert({
          incident_id: null,
          source_channel,
          reporter_name,
          text_body,
          media_url,
          media_hash,
          lat,
          lng,
          trust_status: trust.trust_status,
          trust_reason: trust.trust_reason,
          trust_weight: trust.trust_weight,
        })
        .select('*')
        .single()
      if (repErr || !rawReport) throw new Error(repErr?.message ?? 'Failed to insert quarantined report')

      await supabase.from('activity_logs').insert({
        incident_id: null,
        actor_role,
        action: 'SIGNAL_QUARANTINED',
        details: {
          hazard_type: ai.hazard_type,
          trust_status: trust.trust_status,
          trust_reason: trust.trust_reason,
          used_fallback: ai.used_fallback,
        },
      })

      return jsonResponse({
        ok: true,
        incident: null,
        raw_report: rawReport,
        compounded_alert: null,
        clustered: false,
        quarantined: true,
        used_fallback: ai.used_fallback,
      })
    }

    let targetIncident = clusterCandidate ?? null
    const clustered = Boolean(clusterCandidate)

    if (!targetIncident) {
      const initialScore = computeScoreBreakdown({
        severityBase: ai.severity_base,
        lat,
        lng,
        zones,
        reports: [{ trust_status: trust.trust_status, source_channel }],
      })
      const { data: createdInc, error: incErr } = await supabase
        .from('incidents')
        .insert({
          title: ai.concise_headline,
          hazard_type: ai.hazard_type,
          status: 'open',
          lat,
          lng,
          ward_name: ai.ward_name,
          priority_score: initialScore.priority_score,
          confidence_score: initialScore.confidence_score,
          report_count: 1,
          is_compounded: false,
          linked_incident_ids: [],
          score_breakdown: initialScore.score_breakdown,
          ai_summary: ai.ai_summary,
        })
        .select('*')
        .single()
      if (incErr || !createdInc) throw new Error(incErr?.message ?? 'Failed to insert incident')
      targetIncident = createdInc as IncidentRow
    }

    const { data: rawReport, error: repErr } = await supabase
      .from('raw_reports')
      .insert({
        incident_id: targetIncident.id,
        source_channel,
        reporter_name,
        text_body,
        media_url,
        media_hash,
        lat,
        lng,
        trust_status: trust.trust_status,
        trust_reason: trust.trust_reason,
        trust_weight: trust.trust_weight,
      })
      .select('*')
      .single()
    if (repErr || !rawReport) throw new Error(repErr?.message ?? 'Failed to insert raw_report')

    if (clustered) {
      const { data: clusterReports, error: crErr } = await supabase
        .from('raw_reports')
        .select('trust_status, source_channel')
        .eq('incident_id', targetIncident.id)
      if (crErr) throw new Error(crErr.message)

      const allReports = clusterReports ?? [{ trust_status: trust.trust_status, source_channel }]
      const trustedCount = allReports.filter((r) => !r.trust_status.startsWith('flagged_')).length
      const existingBase =
        targetIncident.score_breakdown?.find((b) => b.type === 'signal' || b.type === 'hazard')?.points ?? 25
      const recalculated = computeScoreBreakdown({
        severityBase: isFlagged ? existingBase : ai.severity_base,
        lat: targetIncident.lat,
        lng: targetIncident.lng,
        zones,
        reports: allReports,
      })
      const { data: updatedInc, error: updErr } = await supabase
        .from('incidents')
        .update({
          report_count: Math.max(1, trustedCount),
          priority_score: recalculated.priority_score,
          confidence_score: recalculated.confidence_score,
          score_breakdown: recalculated.score_breakdown,
          ai_summary: !isFlagged && trust.trust_weight > 0.5 ? ai.ai_summary : targetIncident.ai_summary,
        })
        .eq('id', targetIncident.id)
        .select('*')
        .single()
      if (updErr) throw new Error(updErr.message)
      if (updatedInc) targetIncident = updatedInc as IncidentRow
    }

    let compounded_alert: IncidentRow | null = null
    if (!isFlagged) {
      const { data: freshActive, error: freshErr } = await supabase
        .from('incidents')
        .select('*')
        .neq('status', 'resolved')
        .eq('is_compounded', false)
      if (freshErr) throw new Error(freshErr.message)

      compounded_alert = await checkCompounding({
        supabase,
        target: targetIncident,
        activeIncidents: (freshActive ?? activeIncidents) as IncidentRow[],
        zones,
      })
    }

    const { error: logErr } = await supabase.from('activity_logs').insert({
      incident_id: targetIncident.id,
      actor_role,
      action: isFlagged ? 'SIGNAL_QUARANTINED' : clustered ? 'SIGNAL_CLUSTERED' : 'INCIDENT_CREATED',
      details: {
        hazard_type: ai.hazard_type,
        trust_status: trust.trust_status,
        trust_reason: trust.trust_reason,
        used_fallback: ai.used_fallback,
        compounded_incident_id: compounded_alert?.id ?? null,
      },
    })
    if (logErr) throw new Error(logErr.message)

    return jsonResponse({
      ok: true,
      incident: targetIncident,
      raw_report: rawReport,
      compounded_alert,
      clustered,
      quarantined: isFlagged,
      used_fallback: ai.used_fallback,
    })
  } catch (err) {
    console.error('ingest-signal error:', err)
    return jsonResponse({ ok: false, error: 'Internal triage processing error' }, 500)
  }
})
