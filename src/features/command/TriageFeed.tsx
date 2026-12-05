import { FunnelSimple, MapPin, Stack, WarningOctagon } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { BorderBeam } from '@/components/ui/border-beam'
import type { IncidentFilter } from '@/features/command/useCommandCenter'
import type { Incident } from '@/lib/supabase'

interface TriageFeedProps {
  loading: boolean
  incidents: Incident[]
  selectedIncidentId: string | null
  filter: IncidentFilter
  onFilterChange: (next: IncidentFilter) => void
  onSelectIncident: (id: string) => void
}

const FILTER_TABS: Array<{ id: IncidentFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'compounded', label: 'Compounded' },
  { id: 'open', label: 'Open' },
  { id: 'active', label: 'Active' },
  { id: 'resolved', label: 'Resolved' },
]

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

function priorityBadgeStyle(score: number, isCompounded: boolean, resolved: boolean): string {
  if (resolved) return 'border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981]'
  if (isCompounded) return 'border-[#FF4500]/60 bg-[#FF4500]/15 text-[#FF4500]'
  if (score >= 75) return 'border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#F59E0B]'
  return 'border-white/[0.16] bg-[#18181B] text-[#F4F4F5]'
}

export function TriageFeed({
  loading,
  incidents,
  selectedIncidentId,
  filter,
  onFilterChange,
  onSelectIncident,
}: TriageFeedProps) {
  return (
    <aside className="flex h-[360px] w-full shrink-0 flex-col border-b border-white/[0.08] bg-[#09090B] lg:h-full lg:w-[400px] lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111113] px-3 py-2">
        <div className="flex flex-wrap items-center gap-0.5">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilterChange(tab.id)}
                className={[
                  'relative rounded-[2px] px-2.5 py-1 text-[11px] font-medium transition-colors',
                  active ? 'text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId="feed-filter-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-[2px] border border-white/[0.16] bg-[#18181B]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            )
          })}
        </div>
        <span className="font-mono-kpi text-[11px] text-[#71717A]">{incidents.length}</span>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-[2px] border border-white/[0.08] bg-[#111113]"
            />
          ))
        ) : incidents.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-[2px] border border-dashed border-white/[0.1] bg-[#111113]/60 p-6 text-center">
            <FunnelSimple weight="light" className="mb-2 size-7 text-[#71717A]" />
            <p className="text-xs font-medium text-[#F4F4F5]">No incidents in this filter</p>
            <p className="mt-1 font-mono-kpi text-[11px] text-[#71717A]">
              Switch tabs or ingest a live signal to populate the queue.
            </p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {incidents.map((inc) => {
              const selected = inc.id === selectedIncidentId
              const isResolved = inc.status === 'resolved'
              const isActiveCompounded = inc.is_compounded && !isResolved
              const topBreakdown = (inc.score_breakdown ?? []).slice(0, 3)

              return (
                <motion.button
                  key={inc.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={SPRING}
                  type="button"
                  onClick={() => onSelectIncident(inc.id)}
                  className={[
                    'relative w-full overflow-hidden rounded-[2px] border p-3 text-left transition-colors',
                    isActiveCompounded
                      ? 'border-[#FF4500]/45 border-l-2 border-l-[#FF4500] bg-[#111113] hover:border-[#FF4500]/75'
                      : isResolved
                        ? 'border-white/[0.08] border-l-2 border-l-[#10B981] bg-[#111113]/70 hover:border-white/[0.18]'
                        : 'border-white/[0.08] bg-[#111113] hover:border-white/[0.2]',
                    selected ? 'ring-1 ring-[#F4F4F5]/60' : '',
                  ].join(' ')}
                >
                  {isActiveCompounded && (
                    <BorderBeam size={100} duration={4.5} colorFrom="#FF4500" />
                  )}

                  {/* Row 1: Priority, Confidence, Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 font-mono-kpi text-[11px] font-semibold ${priorityBadgeStyle(inc.priority_score, inc.is_compounded, isResolved)}`}
                      >
                        {isActiveCompounded && (
                          <>
                            <span className="size-1.5 animate-pulse rounded-full bg-[#FF4500]" />
                            <WarningOctagon weight="bold" className="size-3" />
                          </>
                        )}
                        P{inc.priority_score}
                      </span>
                      <span className="font-mono-kpi text-[10px] text-[#71717A]">
                        {inc.confidence_score}% CONF
                      </span>
                    </div>

                    <span
                      className={[
                        'rounded-[2px] border px-1.5 py-0.5 font-mono-kpi text-[9px] tracking-wider uppercase',
                        isResolved
                          ? 'border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981]'
                          : 'border-white/[0.1] bg-[#09090B] text-[#A1A1AA]',
                      ].join(' ')}
                    >
                      {isResolved ? 'VERIFIED CLOSED' : inc.status.replace('_', ' ')}
                    </span>
                  </div>

                  {/* Row 2: Headline + Ward / Signals */}
                  <h3 className="font-heading mt-2 line-clamp-2 text-sm leading-snug font-semibold text-[#F4F4F5]">
                    {inc.title}
                  </h3>

                  <div className="mt-1.5 flex items-center justify-between gap-2 font-mono-kpi text-[10px] text-[#71717A]">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin weight="regular" className="size-3 shrink-0 text-[#A1A1AA]" />
                      {inc.ward_name}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-[#A1A1AA]">
                      <Stack weight="regular" className="size-3" />
                      {inc.report_count} {inc.report_count === 1 ? 'signal' : 'signals'}
                    </span>
                  </div>

                  {/* Row 3: Top Explainable Score Chips */}
                  {topBreakdown.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {topBreakdown.map((item, idx) => (
                        <span
                          key={`${inc.id}-sb-${idx}`}
                          className="rounded-[2px] border border-white/[0.08] bg-[#18181B] px-1.5 py-0.5 font-mono-kpi text-[10px] text-[#A1A1AA]"
                        >
                          {item.label.replace(/^Zone Overlap:\s*|^Base Hazard:\s*|^Corroboration:\s*/i, '')}{' '}
                          <span className={item.points >= 0 ? 'text-[#F4F4F5]' : 'text-[#F59E0B]'}>
                            {item.points >= 0 ? `+${item.points}` : item.points}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </motion.button>
              )
            })}
          </AnimatePresence>
        )}
      </div>
    </aside>
  )
}
