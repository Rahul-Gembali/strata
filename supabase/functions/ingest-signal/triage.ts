import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1'
import type { SignalAIOutput } from './gemini.ts'

export interface RiskZoneRow {
  id: string
  name: string
  zone_type: 'flood_pocket' | 'power_grid' | 'hospital' | 'school' | 'blocked_road'
  severity_weight: number
  geojson: { geometry?: { coordinates?: number[][][] }; coordinates?: number[][][] }
  center_lat: number
  center_lng: number
}

export interface IncidentRow {
  id: string
  title: string
  hazard_type: string
  status: string
  lat: number
  lng: number
  ward_name: string
  priority_score: number
  confidence_score: number
  report_count: number
  is_compounded: boolean
  linked_incident_ids: string[]
  score_breakdown: Array<{ label: string; points: number; type: string }>
  ai_summary: string | null
  created_at: string
}

export interface RecentReportRow {
  id: string
  reporter_name: string
  text_body: string
  lat: number
  lng: number
  created_at: string
}

export interface TrustResult {
  trust_status: 'verified' | 'corroborated' | 'flagged_stale' | 'flagged_mismatch' | 'flagged_burst'
  trust_weight: number
  trust_reason: string
}

const ZONE_ALIASES: Array<{ zonePrefix: string; tokens: string[] }> = [
  { zonePrefix: 'jagadamba', tokens: ['jagadamba', 'chitralaya'] },
  { zonePrefix: 'beach', tokens: ['beach', 'rk beach', 'outfall', 'aquarium'] },
  { zonePrefix: 'maddilapalem', tokens: ['maddilapalem', '33kv', 'substation'] },
  { zonePrefix: 'king george', tokens: ['king george', 'kgh'] },
  { zonePrefix: 'mvp', tokens: ['mvp', 'sector-4', 'sector 4'] },
  { zonePrefix: 'rtc', tokens: ['rtc', 'underpass', 'dwaraka'] },
]

export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export function matchRiskZones(lat: number, lng: number, zones: RiskZoneRow[]): RiskZoneRow[] {
  return zones.filter((z) => {
    const ring = z.geojson?.geometry?.coordinates?.[0] ?? z.geojson?.coordinates?.[0]
    if (Array.isArray(ring) && ring.length >= 3 && pointInRing(lng, lat, ring)) {
      return true
    }
    return distanceMeters(lat, lng, z.center_lat, z.center_lng) <= 350
  })
}

export function countScopedBurst(params: {
  lat: number
  lng: number
  reporter_name: string
  text_body: string
  recentReports: RecentReportRow[]
}): number {
  const now = Date.now()
  const normReporter = params.reporter_name.trim().toLowerCase()
  const isDefaultReporter = normReporter === 'citizen observer'
  const normPrefix = params.text_body.trim().slice(0, 40).toLowerCase()

  return params.recentReports.filter((r) => {
    const ts = Date.parse(r.created_at)
    if (!Number.isFinite(ts) || now - ts > 60_000) return false
    if (distanceMeters(params.lat, params.lng, r.lat, r.lng) > 500) return false

    const textMatches = r.text_body.trim().slice(0, 40).toLowerCase() === normPrefix
    const reporterMatches = !isDefaultReporter && r.reporter_name.trim().toLowerCase() === normReporter
    return textMatches || reporterMatches
  }).length
}

export function evaluateTrust(params: {
  lat: number
  lng: number
  source_channel: string
  claimed_timestamp?: string
  hasExistingMediaHash: boolean
  recentBurstCount: number
  willCluster: boolean
  ai: SignalAIOutput
  zones: RiskZoneRow[]
}): TrustResult {
  const { lat, lng, claimed_timestamp, hasExistingMediaHash, recentBurstCount, willCluster, ai, zones } = params
  const parsedTs = claimed_timestamp ? Date.parse(claimed_timestamp) : Number.NaN
  const staleByTime = Number.isFinite(parsedTs) && Date.now() - parsedTs > 6 * 3600 * 1000

  if (hasExistingMediaHash || staleByTime || ai.trust_flags.includes('STALE_MEDIA')) {
    return {
      trust_status: 'flagged_stale',
      trust_weight: 0.1,
      trust_reason: hasExistingMediaHash
        ? 'Quarantined: Duplicate media hash already logged in recent incident history.'
        : 'Quarantined: Media timestamp exceeds 6-hour freshness threshold.',
    }
  }

  const landmark = ai.mentioned_landmark?.toLowerCase() ?? ''
  const matchedAlias = landmark
    ? ZONE_ALIASES.find((a) => a.tokens.some((tok) => landmark.includes(tok)))
    : undefined
  const mismatchedZone = matchedAlias
    ? zones.find(
        (z) =>
          z.name.toLowerCase().startsWith(matchedAlias.zonePrefix) &&
          distanceMeters(lat, lng, z.center_lat, z.center_lng) > 2000,
      )
    : undefined

  if (mismatchedZone || ai.trust_flags.includes('GPS_MISMATCH')) {
    return {
      trust_status: 'flagged_mismatch',
      trust_weight: 0.1,
      trust_reason: mismatchedZone
        ? `Quarantined: GPS coordinates >2km from mentioned ${mismatchedZone.name}.`
        : ai.trust_reason,
    }
  }

  if (recentBurstCount >= 4 || ai.trust_flags.includes('DUPLICATE_SPAM')) {
    return {
      trust_status: 'flagged_burst',
      trust_weight: 0.1,
      trust_reason: 'Quarantined: High-frequency duplicate signal burst detected within 500m / 60s.',
    }
  }

  const corroborated = willCluster || params.source_channel === 'iot_sim'
  return {
    trust_status: corroborated ? 'corroborated' : 'verified',
    trust_weight: 1.0,
    trust_reason: ai.trust_reason,
  }
}

export function computeScoreBreakdown(params: {
  severityBase: number
  lat: number
  lng: number
  zones: RiskZoneRow[]
  reports: Array<{ trust_status: string; source_channel: string }>
}) {
  const { severityBase, lat, lng, zones, reports } = params
  const matchedZones = matchRiskZones(lat, lng, zones)
  const trustedCount = reports.filter((r) => !r.trust_status.startsWith('flagged_')).length
  const flaggedCount = reports.length - trustedCount
  const hasSensor = reports.some((r) => r.source_channel === 'iot_sim' && !r.trust_status.startsWith('flagged_'))

  const basePts = Math.min(35, Math.max(15, Math.round(severityBase)))
  const reportPts = Math.min(25, trustedCount * 6)
  const breakdown: Array<{ label: string; points: number; type: 'signal' | 'zone' | 'trust' | 'compound' }> = [
    { label: 'Base Hazard Severity', points: basePts, type: 'signal' },
    { label: `Corroboration: ${trustedCount} Trusted Signal${trustedCount === 1 ? '' : 's'}`, points: reportPts, type: 'trust' },
  ]

  for (const z of matchedZones) {
    const pts = z.zone_type === 'flood_pocket' || z.zone_type === 'power_grid' || z.zone_type === 'hospital' ? 25 : 15
    breakdown.push({ label: `Zone Overlap: ${z.name}`, points: pts, type: 'zone' })
  }

  if (flaggedCount > trustedCount && flaggedCount > 0) {
    breakdown.push({ label: `Quarantined Majority Penalty (${flaggedCount} flagged)`, points: -15, type: 'trust' })
  }

  const total = breakdown.reduce((sum, item) => sum + item.points, 0)
  const priority_score = Math.min(99, Math.max(1, total))
  const penaltyCap = trustedCount >= 2 ? Math.min(15, flaggedCount * 15) : flaggedCount * 15
  const confidence_score = Math.min(99, Math.max(5, 45 + trustedCount * 14 + (hasSensor ? 20 : 0) - penaltyCap))
  return { priority_score, confidence_score, score_breakdown: breakdown, matchedZones }
}

export async function checkCompounding(params: {
  supabase: SupabaseClient
  target: IncidentRow
  activeIncidents: IncidentRow[]
  zones: RiskZoneRow[]
}): Promise<IncidentRow | null> {
  const { supabase, target, activeIncidents, zones } = params
  if (target.is_compounded || target.status === 'resolved' || target.report_count < 1) {
    return null
  }

  const nearby = activeIncidents.filter(
    (other) =>
      other.id !== target.id &&
      !other.is_compounded &&
      other.status !== 'resolved' &&
      other.report_count >= 1 &&
      distanceMeters(target.lat, target.lng, other.lat, other.lng) <= 300,
  )

  let headline: string | null = null
  let partner: IncidentRow | null = null
  let reason = ''

  if (target.hazard_type === 'waterlogging') {
    const elec = nearby.find((o) => o.hazard_type === 'electrical')
    const toxic = nearby.find((o) => o.hazard_type === 'toxic_drain')
    if (elec) {
      partner = elec
      headline = 'COMPOUNDED ELECTROCUTION RISK: Floodwater + Live Feeder'
      reason = 'Active waterlogging and electrical feeder hazards collided within 300m.'
    } else if (toxic) {
      partner = toxic
      headline = 'COMPOUNDED BIO-HAZARD: Toxic Runoff Near Critical Zone'
      reason = 'Stormwater inundation collided with toxic drain overflow within 300m.'
    }
  } else if (target.hazard_type === 'electrical') {
    const water = nearby.find((o) => o.hazard_type === 'waterlogging')
    if (water) {
      partner = water
      headline = 'COMPOUNDED ELECTROCUTION RISK: Floodwater + Live Feeder'
      reason = 'Active electrical feeder hazard collided with waterlogging within 300m.'
    }
  } else if (target.hazard_type === 'toxic_drain') {
    const water = nearby.find((o) => o.hazard_type === 'waterlogging')
    const criticalZone = zones.find(
      (z) =>
        (z.zone_type === 'hospital' || z.zone_type === 'school') &&
        distanceMeters(target.lat, target.lng, z.center_lat, z.center_lng) <= 300,
    )
    if (water) {
      partner = water
      headline = 'COMPOUNDED BIO-HAZARD: Toxic Runoff Near Critical Zone'
      reason = 'Toxic drain overflow collided with stormwater runoff within 300m.'
    } else if (criticalZone && target.priority_score >= 65) {
      partner = null
      headline = 'COMPOUNDED BIO-HAZARD: Toxic Runoff Near Critical Zone'
      reason = `High-priority toxic runoff detected within 300m of ${criticalZone.name}.`
    }
  }

  if (!headline) return null

  const linkedIds = Array.from(new Set(partner ? [target.id, partner.id].sort() : [target.id]))
  const { data: existingComp, error: lookupErr } = await supabase
    .from('incidents')
    .select('*')
    .eq('is_compounded', true)
    .neq('status', 'resolved')
    .overlaps('linked_incident_ids', linkedIds)
    .limit(1)
    .maybeSingle()

  if (lookupErr) throw new Error(lookupErr.message)

  const payload = {
    title: headline,
    hazard_type: 'compounded',
    status: existingComp?.status ?? 'open',
    lat: partner ? (target.lat + partner.lat) / 2 : target.lat,
    lng: partner ? (target.lng + partner.lng) / 2 : target.lng,
    ward_name: target.ward_name,
    priority_score: 100,
    confidence_score: 96,
    report_count: target.report_count + (partner?.report_count ?? 0),
    is_compounded: true,
    linked_incident_ids: linkedIds,
    score_breakdown: [
      { label: 'Cascading Hazard Collision (<300m)', points: 65, type: 'compound' },
      { label: 'Corroborated Multi-Signal Escalation', points: 35, type: 'trust' },
    ],
    ai_summary: `${reason} Immediate multi-agency containment and feeder isolation required.`,
  }

  const { data: compRow, error: upsertErr } = existingComp
    ? await supabase.from('incidents').update(payload).eq('id', existingComp.id).select('*').single()
    : await supabase.from('incidents').insert(payload).select('*').single()

  if (upsertErr) throw new Error(upsertErr.message)

  if (compRow && !existingComp) {
    await supabase.from('activity_logs').insert({
      incident_id: compRow.id,
      actor_role: 'ai_triage',
      action: 'COMPOUNDED_ALERT_SYNTHESIZED',
      details: { headline, linked_incident_ids: linkedIds, reason },
    })
  }
  return (compRow as IncidentRow) ?? null
}
