import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { RISK_ZONES } from '@/lib/geoData'
import {
  isSupabaseConfigured,
  supabase,
  type ActivityLog,
  type Dispatch,
  type Incident,
  type RawReport,
  type ResponseUnit,
  type RiskZone,
} from '@/lib/supabase'

export type IncidentFilter = 'all' | 'compounded' | 'open' | 'active' | 'resolved'
export type RealtimeConnectionStatus = 'connecting' | 'live' | 'standby' | 'error'

export interface LayerToggles {
  flood_pocket: boolean
  power_grid: boolean
  hospital: boolean
  school: boolean
  blocked_road: boolean
  units: boolean
}

export function useCommandCenter() {
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [rawReports, setRawReports] = useState<RawReport[]>([])
  const [units, setUnits] = useState<ResponseUnit[]>([])
  const [dispatches, setDispatches] = useState<Dispatch[]>([])
  const [riskZones, setRiskZones] = useState<RiskZone[]>(RISK_ZONES)
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([])
  const [loading, setLoading] = useState(true)
  const [dispatchingUnitId, setDispatchingUnitId] = useState<string | null>(null)
  const [overridingReportId, setOverridingReportId] = useState<string | null>(null)
  const [filter, setFilter] = useState<IncidentFilter>('all')
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null)
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>(
    isSupabaseConfigured ? 'connecting' : 'standby',
  )
  const [layerToggles, setLayerToggles] = useState<LayerToggles>({
    flood_pocket: true,
    power_grid: true,
    hospital: true,
    school: true,
    blocked_road: true,
    units: true,
  })

  const alertedCompoundedRef = useRef<Set<string>>(new Set())

  const loadAllData = useCallback(async () => {
    if (!supabase) {
      setLoading(false)
      setRealtimeStatus('standby')
      return
    }
    try {
      const [incRes, repRes, unitRes, dispRes, zoneRes, logRes] = await Promise.all([
        supabase.from('incidents').select('*').order('priority_score', { ascending: false }),
        supabase.from('raw_reports').select('*').order('created_at', { ascending: false }),
        supabase.from('response_units').select('*').order('callsign'),
        supabase.from('dispatches').select('*').order('updated_at', { ascending: false }),
        supabase.from('risk_zones').select('*'),
        supabase.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(200),
      ])

      const loadedInc = (incRes.data ?? []) as Incident[]
      loadedInc.forEach((inc) => {
        if (inc.is_compounded) alertedCompoundedRef.current.add(inc.id)
      })
      setIncidents(loadedInc)
      setRawReports((repRes.data ?? []) as RawReport[])
      setUnits((unitRes.data ?? []) as ResponseUnit[])
      setDispatches((dispRes.data ?? []) as Dispatch[])
      setRiskZones(zoneRes.data?.length ? (zoneRes.data as RiskZone[]) : RISK_ZONES)
      setActivityLogs((logRes.data ?? []) as ActivityLog[])
    } catch {
      toast.error('Failed to load telemetry from Supabase')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAllData()
    if (!supabase) return

    const channel = supabase
      .channel('strata-command-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const next = payload.new as Incident
          if (next.is_compounded && !alertedCompoundedRef.current.has(next.id)) {
            alertedCompoundedRef.current.add(next.id)
            toast.error(`COMPOUNDED CRITICAL: ${next.title}`, {
              description: `${next.ward_name} · P100 Immediate Dispatch Required`,
            })
          }
        }
        void loadAllData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'raw_reports' }, () => {
        void loadAllData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dispatches' }, () => {
        void loadAllData()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'response_units' }, () => {
        void loadAllData()
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setRealtimeStatus('live')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setRealtimeStatus('error')
      })

    return () => {
      void supabase?.removeChannel(channel)
    }
  }, [loadAllData])

  const filteredIncidents = useMemo(() => {
    const sorted = [...incidents].sort((a, b) => {
      const aPin = a.is_compounded && a.status !== 'resolved' ? 1 : 0
      const bPin = b.is_compounded && b.status !== 'resolved' ? 1 : 0
      if (aPin !== bPin) return bPin - aPin
      if (a.priority_score !== b.priority_score) return b.priority_score - a.priority_score
      return Date.parse(b.created_at) - Date.parse(a.created_at)
    })

    return sorted.filter((inc) => {
      if (filter === 'compounded') return inc.is_compounded
      if (filter === 'open') return inc.status === 'open'
      if (filter === 'active') return inc.status === 'dispatched' || inc.status === 'in_progress'
      if (filter === 'resolved') return inc.status === 'resolved'
      return true
    })
  }, [incidents, filter])

  const selectedIncident = useMemo(
    () => incidents.find((i) => i.id === selectedIncidentId) ?? null,
    [incidents, selectedIncidentId],
  )

  const selectedReports = useMemo(() => {
    if (!selectedIncident) return []
    const ids = new Set([selectedIncident.id, ...(selectedIncident.linked_incident_ids ?? [])])
    return rawReports.filter((r) => r.incident_id && ids.has(r.incident_id))
  }, [rawReports, selectedIncident])

  const selectedDispatch = useMemo(() => {
    if (!selectedIncident) return null
    return dispatches.find((d) => d.incident_id === selectedIncident.id) ?? null
  }, [dispatches, selectedIncident])

  const selectedLogs = useMemo(() => {
    if (!selectedIncident) return []
    return activityLogs.filter((l) => l.incident_id === selectedIncident.id)
  }, [activityLogs, selectedIncident])

  const kpis = useMemo(
    () => ({
      activeCount: incidents.filter((i) => i.status !== 'resolved').length,
      compoundedCount: incidents.filter((i) => i.is_compounded && i.status !== 'resolved').length,
      totalSignalsMerged: incidents.reduce((sum, i) => sum + i.report_count, 0),
      availableUnits: units.filter((u) => u.status === 'available').length,
      realtimeStatus,
    }),
    [incidents, units, realtimeStatus],
  )

  const toggleLayer = useCallback((key: keyof LayerToggles) => {
    setLayerToggles((prev) => ({ ...prev, [key]: !prev[key] }))
  }, [])

  const dispatchUnit = useCallback(
    async (incidentId: string, unitId: string, routeWarning: string | null) => {
      if (!supabase) {
        toast.error('Supabase is not configured')
        return
      }
      setDispatchingUnitId(unitId)
      try {
        const clientSyncId = crypto.randomUUID()
        const { error: dErr } = await supabase.from('dispatches').insert({
          incident_id: incidentId,
          unit_id: unitId,
          route_warning: routeWarning,
          client_sync_id: clientSyncId,
          status: 'assigned',
        })
        if (dErr) throw dErr

        const [{ error: uErr }, { error: iErr }, { error: lErr }] = await Promise.all([
          supabase.from('response_units').update({ status: 'en_route', active_incident_id: incidentId }).eq('id', unitId),
          supabase.from('incidents').update({ status: 'dispatched' }).eq('id', incidentId),
          supabase.from('activity_logs').insert({
            incident_id: incidentId,
            actor_role: 'commander',
            action: 'UNIT_DISPATCHED',
            details: { unit_id: unitId, route_warning: routeWarning, client_sync_id: clientSyncId },
          }),
        ])
        if (uErr || iErr || lErr) throw uErr ?? iErr ?? lErr

        toast.success('Response unit dispatched')
        await loadAllData()
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to dispatch unit')
      } finally {
        setDispatchingUnitId(null)
      }
    },
    [loadAllData],
  )

  const overrideReportTrust = useCallback(
    async (reportId: string, incidentId: string, nextStatus: 'verified' | 'flagged_stale') => {
      if (!supabase) {
        toast.error('Supabase is not configured')
        return
      }
      setOverridingReportId(reportId)
      const nextWeight = nextStatus === 'verified' ? 1.0 : 0.1
      try {
        const { error: rErr } = await supabase
          .from('raw_reports')
          .update({ trust_status: nextStatus, trust_weight: nextWeight })
          .eq('id', reportId)
        if (rErr) throw rErr

        await supabase.from('activity_logs').insert({
          incident_id: incidentId,
          actor_role: 'commander',
          action: 'TRUST_OVERRIDE',
          details: { report_id: reportId, next_status: nextStatus, trust_weight: nextWeight },
        })
        toast.success(`Signal marked as ${nextStatus === 'verified' ? 'Verified (1.0x)' : 'Quarantined (0.1x)'}`)
        await loadAllData()
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Trust override failed')
      } finally {
        setOverridingReportId(null)
      }
    },
    [loadAllData],
  )

  return {
    loading,
    incidents,
    filteredIncidents,
    units,
    dispatches,
    riskZones,
    filter,
    setFilter,
    selectedIncident,
    selectedReports,
    selectedDispatch,
    selectedLogs,
    selectIncident: setSelectedIncidentId,
    kpis,
    layerToggles,
    toggleLayer,
    dispatchUnit,
    dispatchingUnitId,
    overrideReportTrust,
    overridingReportId,
    refreshData: loadAllData,
  }
}
