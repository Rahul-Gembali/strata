import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  compressImageToDataUrl,
  createDemoSnapshotDataUrl,
  enqueueOfflineAction,
  getOfflineQueue,
  removeOfflineAction,
  type OfflineQueueItem,
} from '@/lib/offlineQueue'
import {
  ingestSignal,
  supabase,
  type Dispatch,
  type Incident,
  type IngestSignalResponse,
  type ProofMetadata,
  type ResponseUnit,
  type SourceChannel,
} from '@/lib/supabase'
import { distanceMeters } from '@/lib/triageMath'

export interface ActiveFieldTask {
  dispatch: Dispatch
  incident: Incident
  unit: ResponseUnit
}

export interface CitizenReceipt {
  queued: boolean
  clientSyncId?: string
  response?: IngestSignalResponse
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',')
  const mimeMatch = header.match(/data:(.*?);/)
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg'
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mime })
}

export function useFieldOps() {
  const [isBrowserOnline, setIsBrowserOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )
  const [isDeadZoneSimulated, setIsDeadZoneSimulated] = useState(false)
  const [queuedItems, setQueuedItems] = useState<OfflineQueueItem[]>(() => getOfflineQueue())
  const [isSyncing, setIsSyncing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submittingCitizen, setSubmittingCitizen] = useState(false)
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null)
  const [dispatches, setDispatches] = useState<Dispatch[]>([])
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [units, setUnits] = useState<ResponseUnit[]>([])

  const isOffline = isDeadZoneSimulated || !isBrowserOnline
  const wasOfflineRef = useRef(isOffline)
  const isSyncingRef = useRef(false)

  const loadFieldData = useCallback(async () => {
    if (!supabase) {
      setLoading(false)
      return
    }
    try {
      const [dRes, iRes, uRes] = await Promise.all([
        supabase.from('dispatches').select('*').neq('status', 'verified_closed').order('updated_at', { ascending: false }),
        supabase.from('incidents').select('*'),
        supabase.from('response_units').select('*').order('callsign'),
      ])
      setDispatches((dRes.data ?? []) as Dispatch[])
      setIncidents((iRes.data ?? []) as Incident[])
      setUnits((uRes.data ?? []) as ResponseUnit[])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const onOnline = () => setIsBrowserOnline(true)
    const onOffline = () => setIsBrowserOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    void loadFieldData()
    if (!supabase) return

    const channel = supabase
      .channel('strata-field-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'dispatches' }, () => void loadFieldData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => void loadFieldData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'response_units' }, () => void loadFieldData())
      .subscribe()

    return () => {
      void supabase?.removeChannel(channel)
    }
  }, [loadFieldData])

  const activeTasks = useMemo<ActiveFieldTask[]>(() => {
    return dispatches
      .map((dispatch) => {
        const incident = incidents.find((i) => i.id === dispatch.incident_id)
        const unit = units.find((u) => u.id === dispatch.unit_id)
        return incident && unit ? { dispatch, incident, unit } : null
      })
      .filter((t): t is ActiveFieldTask => t !== null)
  }, [dispatches, incidents, units])

  const uploadProofImage = useCallback(async (dataUrlOrUrl: string, pathPrefix: string): Promise<string> => {
    if (!dataUrlOrUrl) return ''
    if (dataUrlOrUrl.startsWith('http://') || dataUrlOrUrl.startsWith('https://')) {
      return dataUrlOrUrl
    }
    if (!supabase) return dataUrlOrUrl
    try {
      const blob = dataUrlToBlob(dataUrlOrUrl)
      const filePath = `${pathPrefix}/${crypto.randomUUID()}.jpg`
      const { error } = await supabase.storage.from('hazard-proofs').upload(filePath, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      })
      if (error) return dataUrlOrUrl
      const { data } = supabase.storage.from('hazard-proofs').getPublicUrl(filePath)
      return data.publicUrl || dataUrlOrUrl
    } catch {
      return dataUrlOrUrl
    }
  }, [])

  const submitCitizenReport = useCallback(
    async (params: {
      reporter_name: string
      text_body: string
      source_channel: SourceChannel
      lat: number
      lng: number
      mediaDataUrl?: string | null
      media_hash?: string | null
      claimed_timestamp?: string
    }): Promise<CitizenReceipt | null> => {
      if (!params.text_body.trim()) {
        toast.error('Please enter a brief hazard description')
        return null
      }
      const clientSyncId = crypto.randomUUID()
      if (isOffline) {
        const updated = enqueueOfflineAction({
          kind: 'CITIZEN_REPORT',
          clientSyncId,
          queuedAt: new Date().toISOString(),
          payload: params,
        })
        setQueuedItems(updated)
        toast.warning('Dead Zone Active — Citizen report queued locally')
        return { queued: true, clientSyncId }
      }

      setSubmittingCitizen(true)
      try {
        const media_url = params.mediaDataUrl
          ? await uploadProofImage(params.mediaDataUrl, 'citizen')
          : null
        const { data, error } = await ingestSignal({
          text_body: params.text_body,
          source_channel: params.source_channel,
          reporter_name: params.reporter_name.trim() || 'Citizen Observer',
          lat: params.lat,
          lng: params.lng,
          media_url,
          media_hash: params.media_hash ?? null,
          claimed_timestamp: params.claimed_timestamp,
        })
        if (error || !data) {
          toast.error(error ?? 'Failed to ingest citizen signal')
          return null
        }
        toast.success(data.clustered ? 'Corroborated into active cluster' : 'Hazard triaged to Command Center')
        return { queued: false, response: data }
      } finally {
        setSubmittingCitizen(false)
      }
    },
    [isOffline, uploadProofImage],
  )

  const markResponderArrived = useCallback(
    async (task: ActiveFieldTask, lat: number, lng: number) => {
      const clientSyncId = crypto.randomUUID()
      if (isOffline) {
        const updated = enqueueOfflineAction({
          kind: 'RESPONDER_ARRIVE',
          clientSyncId,
          queuedAt: new Date().toISOString(),
          payload: {
            dispatchId: task.dispatch.id,
            incidentId: task.incident.id,
            unitId: task.unit.id,
            lat,
            lng,
            capturedAt: new Date().toISOString(),
          },
        })
        setQueuedItems(updated)
        toast.warning('Dead Zone Active — Arrival update queued locally')
        return
      }
      if (!supabase) {
        toast.error('Supabase is not configured')
        return
      }
      setUpdatingTaskId(task.dispatch.id)
      try {
        await Promise.all([
          supabase.from('dispatches').update({ status: 'arrived' }).eq('id', task.dispatch.id),
          supabase.from('response_units').update({ status: 'on_scene' }).eq('id', task.unit.id),
          supabase.from('incidents').update({ status: 'in_progress' }).eq('id', task.incident.id),
          supabase.from('activity_logs').insert({
            incident_id: task.incident.id,
            actor_role: 'responder',
            action: 'RESPONDER_ON_SCENE',
            details: { unit_callsign: task.unit.callsign, lat, lng },
          }),
        ])
        toast.success(`${task.unit.callsign} marked On Scene`)
        await loadFieldData()
      } finally {
        setUpdatingTaskId(null)
      }
    },
    [isOffline, loadFieldData],
  )

  const submitVerifiedClosure = useCallback(
    async (params: {
      task: ActiveFieldTask
      beforeProofDataUrl: string
      afterProofDataUrl: string
      lat: number
      lng: number
    }): Promise<{ ok: boolean; error?: string }> => {
      const { task, beforeProofDataUrl, afterProofDataUrl, lat, lng } = params
      if (!beforeProofDataUrl || !afterProofDataUrl) {
        const error = 'Both Before and After photos are required for ground closure.'
        toast.error(error)
        return { ok: false, error }
      }
      const dist = Math.round(distanceMeters(lat, lng, task.incident.lat, task.incident.lng))
      if (dist > 150) {
        const error = `Geo-Lock Failed: Responder is ${dist}m from incident site (must be <= 150m to prevent paper closure).`
        toast.error(error)
        return { ok: false, error }
      }

      const nowIso = new Date().toISOString()
      const clientSyncId = crypto.randomUUID()
      const beforeMeta: ProofMetadata = { captured_at: nowIso, lat, lng, offline_queued: isOffline }
      const afterMeta: ProofMetadata = { captured_at: nowIso, lat, lng, offline_queued: isOffline }

      if (isOffline) {
        const updated = enqueueOfflineAction({
          kind: 'RESPONDER_CLOSE',
          clientSyncId,
          queuedAt: nowIso,
          payload: {
            dispatchId: task.dispatch.id,
            incidentId: task.incident.id,
            unitId: task.unit.id,
            beforeProofDataUrl,
            beforeMeta,
            afterProofDataUrl,
            afterMeta,
          },
        })
        setQueuedItems(updated)
        toast.warning('Offline — Verified closure proof queued locally (zero data loss)')
        return { ok: true }
      }

      if (!supabase) return { ok: false, error: 'Supabase is not configured' }
      setUpdatingTaskId(task.dispatch.id)
      try {
        const [beforeUrl, afterUrl] = await Promise.all([
          uploadProofImage(beforeProofDataUrl, `closures/${task.dispatch.id}/before`),
          uploadProofImage(afterProofDataUrl, `closures/${task.dispatch.id}/after`),
        ])
        const { error: dispatchErr } = await supabase
          .from('dispatches')
          .update({
            status: 'verified_closed',
            before_proof_url: beforeUrl,
            before_proof_meta: beforeMeta,
            after_proof_url: afterUrl,
            after_proof_meta: afterMeta,
            client_sync_id: clientSyncId,
          })
          .eq('id', task.dispatch.id)
        if (dispatchErr) {
          toast.error(dispatchErr.message)
          return { ok: false, error: dispatchErr.message }
        }

        const [incRes, unitRes, logRes] = await Promise.all([
          supabase.from('incidents').update({ status: 'resolved' }).eq('id', task.incident.id),
          supabase
            .from('response_units')
            .update({ status: 'available', active_incident_id: null })
            .eq('id', task.unit.id),
          supabase.from('activity_logs').insert({
            incident_id: task.incident.id,
            actor_role: 'responder',
            action: 'VERIFIED_GROUND_CLOSURE',
            details: { unit_callsign: task.unit.callsign, distance_m: dist, client_sync_id: clientSyncId },
          }),
        ])
        const followUpError = incRes.error ?? unitRes.error ?? logRes.error
        if (followUpError) {
          toast.error(followUpError.message)
          return { ok: false, error: followUpError.message }
        }
        toast.success(`Verified closure logged for ${task.unit.callsign}`)
        await loadFieldData()
        return { ok: true }
      } finally {
        setUpdatingTaskId(null)
      }
    },
    [isOffline, loadFieldData, uploadProofImage],
  )

  const syncOfflineQueue = useCallback(async () => {
    const items = getOfflineQueue()
    if (items.length === 0 || isOffline || isSyncingRef.current || !supabase) return
    isSyncingRef.current = true
    setIsSyncing(true)
    let syncedCount = 0
    const safeDataImageRe = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
    const supabaseBase =
      (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''
    const allowedStoragePrefix = supabaseBase
      ? `${supabaseBase}/storage/v1/object/public/hazard-proofs/`
      : ''
    const isValidProofInput = (val: string) =>
      safeDataImageRe.test(val) || (Boolean(allowedStoragePrefix) && val.startsWith(allowedStoragePrefix))

    try {
      for (const item of items) {
        if (item.kind === 'CITIZEN_REPORT') {
          if (item.payload.mediaDataUrl && !isValidProofInput(item.payload.mediaDataUrl)) {
            setQueuedItems(removeOfflineAction(item.clientSyncId))
            toast.warning('Dropped invalid queued citizen media payload')
            continue
          }
          const media_url = item.payload.mediaDataUrl
            ? item.payload.mediaDataUrl.startsWith('data:')
              ? await uploadProofImage(item.payload.mediaDataUrl, 'citizen')
              : item.payload.mediaDataUrl
            : null
          const { error } = await ingestSignal({
            text_body: item.payload.text_body,
            source_channel: item.payload.source_channel,
            reporter_name: item.payload.reporter_name || 'Citizen Observer',
            lat: item.payload.lat,
            lng: item.payload.lng,
            media_url,
            media_hash: item.payload.media_hash ?? null,
            claimed_timestamp: item.payload.claimed_timestamp,
          })
          if (!error) {
            setQueuedItems(removeOfflineAction(item.clientSyncId))
            syncedCount += 1
          }
        } else if (item.kind === 'RESPONDER_ARRIVE') {
          const { data: curr, error: fetchErr } = await supabase
            .from('dispatches')
            .select('status')
            .eq('id', item.payload.dispatchId)
            .maybeSingle()
          if (fetchErr) continue
          if (curr && curr.status === 'assigned') {
            const [dRes, uRes, iRes, lRes] = await Promise.all([
              supabase.from('dispatches').update({ status: 'arrived' }).eq('id', item.payload.dispatchId),
              supabase.from('response_units').update({ status: 'on_scene' }).eq('id', item.payload.unitId),
              supabase.from('incidents').update({ status: 'in_progress' }).eq('id', item.payload.incidentId),
              supabase.from('activity_logs').insert({
                incident_id: item.payload.incidentId,
                actor_role: 'responder',
                action: 'RESPONDER_ON_SCENE',
                details: { synced_offline: true, client_sync_id: item.clientSyncId },
              }),
            ])
            if (dRes.error || uRes.error || iRes.error || lRes.error) continue
          }
          setQueuedItems(removeOfflineAction(item.clientSyncId))
          syncedCount += 1
        } else if (item.kind === 'RESPONDER_CLOSE') {
          const [{ data: curr, error: dFetchErr }, { data: inc, error: iFetchErr }] = await Promise.all([
            supabase
              .from('dispatches')
              .select('status, client_sync_id, incident_id')
              .eq('id', item.payload.dispatchId)
              .maybeSingle(),
            supabase
              .from('incidents')
              .select('id, lat, lng, status')
              .eq('id', item.payload.incidentId)
              .maybeSingle(),
          ])
          if (dFetchErr || iFetchErr) continue
          if (!curr || !inc) {
            setQueuedItems(removeOfflineAction(item.clientSyncId))
            toast.warning('Dropped stale queued closure: dispatch or incident no longer exists')
            continue
          }
          if (curr.status === 'verified_closed' || curr.client_sync_id === item.clientSyncId) {
            setQueuedItems(removeOfflineAction(item.clientSyncId))
            syncedCount += 1
            continue
          }

          const beforeDist = distanceMeters(item.payload.beforeMeta.lat, item.payload.beforeMeta.lng, inc.lat, inc.lng)
          const afterDist = distanceMeters(item.payload.afterMeta.lat, item.payload.afterMeta.lng, inc.lat, inc.lng)
          const proofsValid =
            isValidProofInput(item.payload.beforeProofDataUrl) &&
            isValidProofInput(item.payload.afterProofDataUrl)
          if (!proofsValid || beforeDist > 150 || afterDist > 150) {
            setQueuedItems(removeOfflineAction(item.clientSyncId))
            toast.warning('Dropped invalid or out-of-range queued closure proof (>150m geo-lock)')
            continue
          }

          const [beforeUrl, afterUrl] = await Promise.all([
            item.payload.beforeProofDataUrl.startsWith('data:')
              ? uploadProofImage(item.payload.beforeProofDataUrl, `closures/${item.payload.dispatchId}/before`)
              : Promise.resolve(item.payload.beforeProofDataUrl),
            item.payload.afterProofDataUrl.startsWith('data:')
              ? uploadProofImage(item.payload.afterProofDataUrl, `closures/${item.payload.dispatchId}/after`)
              : Promise.resolve(item.payload.afterProofDataUrl),
          ])
          const { error: dispatchErr } = await supabase
            .from('dispatches')
            .update({
              status: 'verified_closed',
              before_proof_url: beforeUrl,
              before_proof_meta: item.payload.beforeMeta,
              after_proof_url: afterUrl,
              after_proof_meta: item.payload.afterMeta,
              client_sync_id: item.clientSyncId,
            })
            .eq('id', item.payload.dispatchId)
          if (dispatchErr) {
            toast.error(`Offline closure sync failed: ${dispatchErr.message}`)
            continue
          }

          const [incRes, unitRes, logRes] = await Promise.all([
            supabase.from('incidents').update({ status: 'resolved' }).eq('id', item.payload.incidentId),
            supabase
              .from('response_units')
              .update({ status: 'available', active_incident_id: null })
              .eq('id', item.payload.unitId),
            supabase.from('activity_logs').insert({
              incident_id: item.payload.incidentId,
              actor_role: 'responder',
              action: 'VERIFIED_GROUND_CLOSURE',
              details: { synced_offline: true, client_sync_id: item.clientSyncId },
            }),
          ])
          if (incRes.error || unitRes.error || logRes.error) continue

          setQueuedItems(removeOfflineAction(item.clientSyncId))
          syncedCount += 1
        }
      }
      if (syncedCount > 0) {
        toast.success(`Synced ${syncedCount} queued field update${syncedCount === 1 ? '' : 's'} to Command Center`)
        await loadFieldData()
      }
    } finally {
      isSyncingRef.current = false
      setIsSyncing(false)
    }
  }, [isOffline, loadFieldData, uploadProofImage])

  useEffect(() => {
    if (wasOfflineRef.current && !isOffline && queuedItems.length > 0) {
      void syncOfflineQueue()
    }
    wasOfflineRef.current = isOffline
  }, [isOffline, queuedItems.length, syncOfflineQueue])

  return {
    loading,
    isOffline,
    isDeadZoneSimulated,
    setIsDeadZoneSimulated,
    queuedItems,
    isSyncing,
    activeTasks,
    submittingCitizen,
    updatingTaskId,
    submitCitizenReport,
    markResponderArrived,
    submitVerifiedClosure,
    syncOfflineQueue,
    compressFile: compressImageToDataUrl,
    captureDemoPhoto: createDemoSnapshotDataUrl,
  }
}
