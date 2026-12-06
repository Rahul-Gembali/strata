import { useCallback, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import {
  ingestSignal,
  isSupabaseConfigured,
  supabase,
  type Incident,
  type RawReport,
} from '@/lib/supabase'

export interface HeroStats {
  activeIncidents: number
  signalsMerged: number
  compoundedAlerts: number
  resolvedVerified: number
  latestIncidentTitle: string
  latestSignalText: string
  isConnected: boolean
}

export interface HeroTestResult {
  headline: string
  hazardType: string
  priorityScore: number
  badge: 'NEW' | 'CLUSTERED' | 'QUARANTINED' | 'COMPOUNDED'
  latencyMs: number
}

const DEFAULT_HERO_SIGNAL =
  'Knee-deep stormwater pooling near Maddilapalem bus bay approaching 33kV feeder pole.'

export function useHeroStats() {
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [reports, setReports] = useState<RawReport[]>([])
  const [isConnected, setIsConnected] = useState(false)
  const [isInjecting, setIsInjecting] = useState(false)
  const [lastTestResult, setLastTestResult] = useState<HeroTestResult | null>(null)

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const baseUrl = `${origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}`
  const citizenUrl = `${baseUrl}/field?tab=citizen`
  const responderUrl = `${baseUrl}/field?tab=responder`

  const loadHeroMetrics = useCallback(async () => {
    if (!supabase) return
    const [incRes, repRes] = await Promise.all([
      supabase.from('incidents').select('*').order('updated_at', { ascending: false }),
      supabase.from('raw_reports').select('*').order('created_at', { ascending: false }).limit(20),
    ])
    if (incRes.data) setIncidents(incRes.data as Incident[])
    if (repRes.data) setReports(repRes.data as RawReport[])
  }, [])

  useEffect(() => {
    void loadHeroMetrics()
    if (!supabase) return

    const channel = supabase
      .channel('strata-hero-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => {
        void loadHeroMetrics()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'raw_reports' }, () => {
        void loadHeroMetrics()
      })
      .subscribe((status) => {
        setIsConnected(status === 'SUBSCRIBED')
      })

    return () => {
      void supabase?.removeChannel(channel)
    }
  }, [loadHeroMetrics])

  const stats = useMemo<HeroStats>(() => {
    const activeIncidents = incidents.filter((i) => i.status !== 'resolved').length
    const signalsMerged = incidents.reduce((sum, i) => sum + i.report_count, 0)
    const compoundedAlerts = incidents.filter((i) => i.is_compounded && i.status !== 'resolved').length
    const resolvedVerified = incidents.filter((i) => i.status === 'resolved').length
    const latestInc = incidents[0]
    const latestRep = reports[0]

    return {
      activeIncidents,
      signalsMerged,
      compoundedAlerts,
      resolvedVerified,
      latestIncidentTitle: latestInc?.title ?? 'Jagadamba Junction Severe Waterlogging Cluster',
      latestSignalText:
        latestRep?.text_body ??
        (isSupabaseConfigured
          ? 'Awaiting incoming field telemetry on Realtime channel...'
          : 'Configure Supabase env vars to stream live Realtime signals.'),
      isConnected,
    }
  }, [incidents, reports, isConnected])

  const fireQuickSignal = useCallback(
    async (customText?: string) => {
      const text = (customText ?? '').trim() || DEFAULT_HERO_SIGNAL
      setIsInjecting(true)
      const startedAt = performance.now()

      try {
        const { data, error } = await ingestSignal({
          text_body: text,
          source_channel: 'citizen_web',
          reporter_name: 'Hero Live Sandbox',
          lat: 17.7351,
          lng: 83.321,
          actor_role: 'ai_triage',
        })

        const latencyMs = Math.max(1, Math.round(performance.now() - startedAt))
        if (error || !data || !data.incident) {
          toast.error(error ?? 'Live triage request failed')
          return
        }

        let badge: HeroTestResult['badge'] = 'NEW'
        if (data.compounded_alert) badge = 'COMPOUNDED'
        else if (data.raw_report?.trust_status?.startsWith('flagged_')) badge = 'QUARANTINED'
        else if (data.clustered) badge = 'CLUSTERED'

        const target = data.compounded_alert ?? data.incident
        setLastTestResult({
          headline: target.title,
          hazardType: target.hazard_type,
          priorityScore: target.priority_score,
          badge,
          latencyMs,
        })

        toast.success(`${badge} · P${target.priority_score} (${latencyMs}ms)`, {
          description: target.title,
        })
        await loadHeroMetrics()
      } finally {
        setIsInjecting(false)
      }
    },
    [loadHeroMetrics],
  )

  return {
    stats,
    isInjecting,
    lastTestResult,
    fireQuickSignal,
    citizenUrl,
    responderUrl,
    defaultSignalText: DEFAULT_HERO_SIGNAL,
  }
}
