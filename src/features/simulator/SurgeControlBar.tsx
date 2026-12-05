import { ArrowsClockwise, Pause, Play, SkipForward } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { HydraulicHoldButton } from '@/components/ui/hydraulic-hold-button'
import type { OutcomeBadge, SurgeOutcome, SurgeStatus } from '@/features/simulator/useSurgeSimulator'

interface SurgeControlBarProps {
  status: SurgeStatus
  currentIndex: number
  totalEvents: number
  simClock: string
  inFlight: boolean
  isResetting: boolean
  lastOutcome: SurgeOutcome | null
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onStep: () => void
  onReset: () => void
}

const OUTCOME_STYLE: Record<OutcomeBadge, string> = {
  COMPOUNDED: 'border-[#FF4500]/50 bg-[#FF4500]/15 text-[#FF4500]',
  QUARANTINED: 'border-[#F59E0B]/45 bg-[#F59E0B]/15 text-[#F59E0B]',
  CLUSTERED: 'border-white/25 bg-white/10 text-[#F4F4F5]',
  NEW: 'border-white/[0.14] bg-[#09090B] text-[#A1A1AA]',
  ERROR: 'border-[#FF4500]/40 bg-[#FF4500]/10 text-[#FF4500]',
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function SurgeControlBar({
  status,
  currentIndex,
  totalEvents,
  simClock,
  inFlight,
  isResetting,
  lastOutcome,
  onStart,
  onPause,
  onResume,
  onStep,
  onReset,
}: SurgeControlBarProps) {
  const dotClass =
    status === 'running'
      ? 'bg-[#FF4500] animate-pulse'
      : status === 'paused'
        ? 'bg-[#F59E0B]'
        : status === 'completed'
          ? 'bg-[#10B981]'
          : 'bg-[#71717A]'

  const progressPct = Math.round((currentIndex / Math.max(1, totalEvents)) * 100)

  return (
    <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#111113] px-4 py-1.5">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className={`size-1.5 rounded-full ${dotClass}`} />
          <span className="font-mono-kpi text-[11px] font-semibold tracking-[0.12em] text-[#F4F4F5]">
            SURGE REPLAY
          </span>
        </div>

        <span className="font-mono-kpi text-[11px] text-[#F4F4F5]">{simClock} / 15m</span>

        <div className="flex items-center gap-2">
          <div className="h-[2px] w-20 overflow-hidden bg-white/[0.08]">
            <div
              className="h-full bg-[#FF4500] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-mono-kpi text-[11px] text-[#71717A]">
            {currentIndex}/{totalEvents}
          </span>
        </div>
      </div>

      <div className="hidden min-w-0 flex-1 items-center justify-center px-3 xl:flex">
        <AnimatePresence mode="wait">
          {lastOutcome ? (
            <motion.div
              key={`${lastOutcome.index}-${lastOutcome.badge}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={SPRING}
              className="flex max-w-xl items-center gap-2 truncate"
            >
              <span
                className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-mono-kpi text-[10px] font-semibold ${OUTCOME_STYLE[lastOutcome.badge]}`}
              >
                {lastOutcome.badge}
              </span>
              <span className="truncate font-mono-kpi text-[11px] text-[#F4F4F5]">
                {lastOutcome.detail}
              </span>
            </motion.div>
          ) : (
            <motion.span
              key="surge-idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="truncate font-mono-kpi text-[11px] text-[#71717A]"
            >
              15-MIN VIZAG STORM REPLAY // CLUSTERING, QUARANTINE &amp; 33KV COMPOUNDING
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-1.5">
        {status === 'running' ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={onPause}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border border-[#F59E0B]/40 bg-[#18181B] px-3 text-xs font-medium text-[#F59E0B] hover:border-[#F59E0B]/70"
          >
            <Pause weight="bold" className="size-3.5" /> Pause
          </motion.button>
        ) : status === 'paused' ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={onResume}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border-t border-white/25 bg-[#FF4500] px-3 text-xs font-semibold text-white hover:bg-[#FF4500]/90"
          >
            <Play weight="bold" className="size-3.5" /> Resume
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={SPRING}
            onClick={onStart}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[2px] border-t border-white/25 bg-[#FF4500] px-3.5 text-xs font-semibold text-white hover:bg-[#FF4500]/90"
          >
            <Play weight="bold" className="size-3.5" /> Run Storm Surge
          </motion.button>
        )}

        <button
          type="button"
          disabled={inFlight || status === 'running' || currentIndex >= totalEvents}
          onClick={onStep}
          className="tactile-press inline-flex min-h-[34px] items-center gap-1 rounded-[2px] border border-white/[0.12] bg-[#18181B] px-2.5 text-xs font-medium text-[#F4F4F5] hover:border-white/25 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <SkipForward weight="bold" className="size-3.5 text-[#71717A]" /> Step +1
        </button>

        <HydraulicHoldButton
          onConfirm={onReset}
          disabled={isResetting}
          idleLabel="Hold to Reset"
          holdingLabel="Charging..."
          confirmedLabel="Resetting..."
          icon={
            <ArrowsClockwise
              weight="bold"
              className={`size-3.5 ${isResetting ? 'animate-spin' : ''}`}
            />
          }
        />
      </div>
    </div>
  )
}
