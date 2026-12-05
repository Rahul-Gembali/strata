import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle, ClockCountdown, MapPin, Truck, Warning } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { TacticalFrame } from '@/components/ui/tactical-frame'
import { ResponderProofGate } from '@/features/field/ResponderProofGate'
import type { ActiveFieldTask } from '@/features/field/useFieldOps'
import { foley } from '@/lib/foley'
import type { OfflineQueueItem } from '@/lib/offlineQueue'

interface ResponderTaskViewProps {
  loading: boolean
  tasks: ActiveFieldTask[]
  queuedItems: OfflineQueueItem[]
  updatingTaskId: string | null
  onMarkArrived: (task: ActiveFieldTask, lat: number, lng: number) => Promise<void>
  onCompressFile: (file: File) => Promise<string>
  onCaptureDemoPhoto: (tag: string, subtitle: string) => string
  onSubmitClosure: (params: {
    task: ActiveFieldTask
    beforeProofDataUrl: string
    afterProofDataUrl: string
    lat: number
    lng: number
  }) => Promise<{ ok: boolean; error?: string }>
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function ResponderTaskView({
  loading,
  tasks,
  queuedItems,
  updatingTaskId,
  onMarkArrived,
  onCompressFile,
  onCaptureDemoPhoto,
  onSubmitClosure,
}: ResponderTaskViewProps) {
  const [unitFilter, setUnitFilter] = useState<string>('ALL')
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null)

  const callsigns = Array.from(new Set(tasks.map((t) => t.unit.callsign)))
  const visibleTasks =
    unitFilter === 'ALL' ? tasks : tasks.filter((t) => t.unit.callsign === unitFilter)

  if (loading) {
    return <div className="h-44 animate-pulse rounded-[2px] border border-white/[0.08] bg-[#111113]" />
  }

  if (tasks.length === 0) {
    return (
      <TacticalFrame className="rounded-[2px] bg-[#111113] p-8 text-center">
        <div className="flex flex-col items-center justify-center space-y-3">
          <Truck weight="light" className="size-9 text-[#71717A]" />
          <div className="space-y-1">
            <p className="font-heading text-sm font-semibold text-[#F4F4F5]">
              No Response Units Dispatched Yet
            </p>
            <p className="text-xs text-[#71717A]">
              Dispatch a unit from the Command Center to activate mobile field proof capture.
            </p>
          </div>
          <Link
            to="/command"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] hover:bg-[#F4F4F5]/90"
          >
            Open Command Center <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </TacticalFrame>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {['ALL', ...callsigns].map((cs) => {
          const active = unitFilter === cs
          return (
            <button
              key={cs}
              type="button"
              onClick={() => {
                foley.unlock()
                foley.click(900, 0.04)
                setUnitFilter(cs)
              }}
              className={[
                'relative min-h-[44px] rounded-[2px] border px-3 font-mono-kpi text-[11px] transition-colors',
                active
                  ? 'border-white/30 bg-[#18181B] font-semibold text-[#F4F4F5]'
                  : 'border-white/[0.08] bg-[#111113] text-[#71717A] hover:text-[#F4F4F5]',
              ].join(' ')}
            >
              {cs === 'ALL' ? `All Active Tasks (${tasks.length})` : cs}
              {active && <span className="absolute right-2 bottom-0 left-2 h-[2px] bg-[#FF4500]" />}
            </button>
          )
        })}
      </div>

      {visibleTasks.map((task) => {
        const queuedForDispatch = queuedItems.filter(
          (q) => q.kind !== 'CITIZEN_REPORT' && q.payload.dispatchId === task.dispatch.id,
        )
        const arrived = task.dispatch.status === 'arrived' || expandedTaskId === task.dispatch.id
        return (
          <TacticalFrame key={task.dispatch.id} className="rounded-[2px] bg-[#111113]">
            <div className="space-y-2 border-b border-white/[0.08] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-[2px] border border-white/[0.16] bg-[#18181B] px-2 py-0.5 font-mono-kpi text-[11px] font-semibold text-[#F4F4F5]">
                    {task.unit.callsign}
                  </span>
                  <span
                    className={[
                      'rounded-[2px] border px-2 py-0.5 font-mono-kpi text-[11px] font-semibold',
                      task.incident.is_compounded
                        ? 'border-[#FF4500]/50 bg-[#FF4500]/15 text-[#FF4500]'
                        : 'border-white/[0.12] bg-[#09090B] text-[#A1A1AA]',
                    ].join(' ')}
                  >
                    P{task.incident.priority_score}
                  </span>
                </div>

                <span
                  className={[
                    'rounded-[2px] border px-2 py-0.5 font-mono-kpi text-[10px] tracking-wider uppercase',
                    task.dispatch.status === 'arrived'
                      ? 'border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981]'
                      : 'border-[#F59E0B]/35 bg-[#F59E0B]/10 text-[#F59E0B]',
                  ].join(' ')}
                >
                  {task.dispatch.status === 'arrived' ? 'ON SCENE' : 'ASSIGNED'}
                </span>
              </div>

              <h3 className="font-heading text-sm font-semibold text-[#F4F4F5]">
                {task.incident.title}
              </h3>
              <p className="font-mono-kpi text-[11px] text-[#71717A]">
                <MapPin className="mr-1 inline size-3.5 text-[#A1A1AA]" />
                {task.incident.ward_name} · {task.incident.lat.toFixed(4)}°N ·{' '}
                {task.incident.lng.toFixed(4)}°E
              </p>
            </div>

            <div className="space-y-3 p-4">
              {task.dispatch.route_warning && (
                <div className="flex items-center gap-2 rounded-[2px] border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#F59E0B]">
                  <Warning weight="duotone" className="size-4 shrink-0" />
                  {task.dispatch.route_warning}
                </div>
              )}

              {task.dispatch.status === 'assigned' && (
                <div className="flex flex-wrap items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    transition={SPRING}
                    disabled={updatingTaskId === task.dispatch.id}
                    onClick={() => {
                      foley.unlock()
                      foley.click(1020, 0.05)
                      void onMarkArrived(task, task.incident.lat, task.incident.lng)
                    }}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[2px] bg-[#F4F4F5] px-4 text-xs font-semibold text-[#09090B] hover:bg-[#F4F4F5]/90 disabled:opacity-45"
                  >
                    <CheckCircle weight="bold" className="size-4" />
                    Confirm Arrival on Scene
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => {
                      foley.unlock()
                      foley.click(860, 0.04)
                      setExpandedTaskId(arrived ? null : task.dispatch.id)
                    }}
                    className="tactile-press min-h-[44px] rounded-[2px] border border-white/[0.12] bg-[#09090B] px-3 text-xs font-medium text-[#F4F4F5] hover:border-white/25"
                  >
                    {arrived ? 'Hide Proof Gate' : 'Open Proof Gate'}
                  </button>
                </div>
              )}

              {arrived && (
                <ResponderProofGate
                  task={task}
                  updating={updatingTaskId === task.dispatch.id}
                  onCompressFile={onCompressFile}
                  onCaptureDemoPhoto={onCaptureDemoPhoto}
                  onSubmitClosure={onSubmitClosure}
                />
              )}

              {queuedForDispatch.length > 0 && (
                <div className="space-y-1 rounded-[2px] border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-2.5 font-mono-kpi text-[11px] text-[#F59E0B]">
                  {queuedForDispatch.map((q) => (
                    <div key={q.clientSyncId} className="flex items-center gap-1.5">
                      <ClockCountdown className="size-3.5 shrink-0" />
                      PENDING OFFLINE SYNC: {q.kind} ({new Date(q.queuedAt).toLocaleTimeString()})
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TacticalFrame>
        )
      })}
    </div>
  )
}
