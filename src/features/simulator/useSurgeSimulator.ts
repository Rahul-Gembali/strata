import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { OFFLINE_QUEUE_STORAGE_KEY } from '@/lib/offlineQueue'
import { ingestSignal, resetDemoState } from '@/lib/supabase'
import { SURGE_EVENTS, getSimulatedTimestamp } from '@/lib/surgeScript'

export type SurgeStatus = 'idle' | 'running' | 'paused' | 'completed'
export type OutcomeBadge = 'NEW' | 'CLUSTERED' | 'QUARANTINED' | 'COMPOUNDED' | 'ERROR'

export interface SurgeOutcome {
  index: number
  label: string
  badge: OutcomeBadge
  detail: string
}

export function useSurgeSimulator(options?: { onAfterReset?: () => Promise<void> | void }) {
  const [status, setStatus] = useState<SurgeStatus>('idle')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [inFlight, setInFlight] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [lastOutcome, setLastOutcome] = useState<SurgeOutcome | null>(null)

  const runTokenRef = useRef(0)
  const isMountedRef = useRef(true)
  const onAfterResetRef = useRef(options?.onAfterReset)
  onAfterResetRef.current = options?.onAfterReset

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      runTokenRef.current += 1
    }
  }, [])

  const fireEventAt = useCallback(async (index: number): Promise<boolean> => {
    const item = SURGE_EVENTS[index]
    if (!item) return false
    setInFlight(true)

    try {
      const { data, error } = await ingestSignal({ surge_event_id: index + 1 })
      if (!isMountedRef.current) return false

      if (error || !data) {
        setLastOutcome({
          index: index + 1,
          label: item.label,
          badge: 'ERROR',
          detail: error ?? 'Ingestion failed',
        })
        return false
      }

      let badge: OutcomeBadge = 'NEW'
      let detail = `${data.incident?.ward_name ?? 'Vizag'} · P${data.incident?.priority_score ?? '--'}`

      if (data.compounded_alert) {
        badge = 'COMPOUNDED'
        detail = data.compounded_alert.title
      } else if (data.quarantined || data.raw_report?.trust_status?.startsWith('flagged_')) {
        badge = 'QUARANTINED'
        detail = data.raw_report?.trust_reason ?? data.raw_report?.trust_status ?? 'Signal quarantined'
      } else if (data.clustered) {
        badge = 'CLUSTERED'
        detail = `Merged into ${data.incident?.title ?? 'cluster'} (${data.incident?.report_count ?? 1} signals)`
      }

      setLastOutcome({
        index: index + 1,
        label: item.label,
        badge,
        detail,
      })
      return true
    } finally {
      if (isMountedRef.current) setInFlight(false)
    }
  }, [])

  const runFromIndex = useCallback(
    async (startIdx: number) => {
      const token = ++runTokenRef.current
      setStatus('running')

      for (let idx = startIdx; idx < SURGE_EVENTS.length; idx += 1) {
        if (runTokenRef.current !== token || !isMountedRef.current) return
        await fireEventAt(idx)
        if (runTokenRef.current !== token || !isMountedRef.current) return

        const nextIdx = idx + 1
        setCurrentIndex(nextIdx)
        if (nextIdx >= SURGE_EVENTS.length) {
          setStatus('completed')
          return
        }

        await new Promise((resolve) => setTimeout(resolve, 1800))
      }
    },
    [fireEventAt],
  )

  const startSurge = useCallback(() => {
    const startIdx = status === 'completed' || currentIndex >= SURGE_EVENTS.length ? 0 : currentIndex
    if (startIdx === 0) setCurrentIndex(0)
    void runFromIndex(startIdx)
  }, [currentIndex, runFromIndex, status])

  const pauseSurge = useCallback(() => {
    runTokenRef.current += 1
    setStatus('paused')
  }, [])

  const resumeSurge = useCallback(() => {
    if (currentIndex < SURGE_EVENTS.length) {
      void runFromIndex(currentIndex)
    }
  }, [currentIndex, runFromIndex])

  const stepNext = useCallback(async () => {
    if (inFlight || status === 'running' || currentIndex >= SURGE_EVENTS.length) return
    await fireEventAt(currentIndex)
    if (!isMountedRef.current) return
    const nextIdx = currentIndex + 1
    setCurrentIndex(nextIdx)
    if (nextIdx >= SURGE_EVENTS.length) setStatus('completed')
  }, [currentIndex, fireEventAt, inFlight, status])

  const resetDemo = useCallback(async () => {
    runTokenRef.current += 1
    setIsResetting(true)
    try {
      localStorage.removeItem(OFFLINE_QUEUE_STORAGE_KEY)
      const { error } = await resetDemoState()
      if (error) {
        toast.error(error)
        return
      }
      setCurrentIndex(0)
      setStatus('idle')
      setLastOutcome(null)
      await onAfterResetRef.current?.()
      toast.success('Demo reset to Vizag baseline state')
    } finally {
      if (isMountedRef.current) setIsResetting(false)
    }
  }, [])

  const simMinute =
    currentIndex === 0 ? 0 : SURGE_EVENTS[Math.min(currentIndex - 1, SURGE_EVENTS.length - 1)].simMinute

  return {
    status,
    currentIndex,
    totalEvents: SURGE_EVENTS.length,
    simClock: getSimulatedTimestamp(simMinute),
    inFlight,
    isResetting,
    lastOutcome,
    startSurge,
    pauseSurge,
    resumeSurge,
    stepNext,
    resetDemo,
  }
}
