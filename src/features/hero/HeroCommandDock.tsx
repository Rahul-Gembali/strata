import { useEffect, useState, type FormEvent } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { CornersOut, PaperPlaneTilt } from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BorderBeam } from '@/components/ui/border-beam'
import { NumberTicker } from '@/components/ui/number-ticker'
import { TacticalFrame } from '@/components/ui/tactical-frame'
import type { HeroStats, HeroTestResult } from '@/features/hero/useHeroStats'

interface HeroCommandDockProps {
  stats: HeroStats
  isInjecting: boolean
  lastTestResult: HeroTestResult | null
  defaultSignalText: string
  onSendSignal: (text: string) => Promise<void> | void
  onOpenQrModal: () => void
  citizenUrl: string
}

const SIGNAL_PRESETS = [
  {
    id: 'flood',
    label: '01 Flood',
    text: 'Knee-deep stormwater pooling near Maddilapalem bus bay approach.',
  },
  {
    id: 'wire',
    label: '02 33kV Wire',
    text: 'Sparking 33kV live power wire snapped into standing water near Maddilapalem substation.',
  },
  {
    id: 'kgh',
    label: '03 KGH Gate',
    text: 'Ambulance entry lane rapidly flooding outside King George Hospital gate.',
  },
] as const

const TRIAGE_STEPS = [
  'GEMINI-4-HYDROGEN // EXTRACTING SIGNAL...',
  'SPATIAL ENGINE // CORRELATING VIZAG RISK ZONES...',
  'TRIAGE // SCORING & CHECKING COMPOUNDING...',
] as const

const VERDICT_BADGE_STYLE: Record<HeroTestResult['badge'], string> = {
  COMPOUNDED: 'border-[#FF4500]/50 bg-[#FF4500]/15 text-[#FF4500]',
  QUARANTINED: 'border-[#F59E0B]/50 bg-[#F59E0B]/15 text-[#F59E0B]',
  CLUSTERED: 'border-white/25 bg-white/10 text-[#F4F4F5]',
  NEW: 'border-white/15 bg-white/[0.04] text-[#71717A]',
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function HeroCommandDock({
  stats,
  isInjecting,
  lastTestResult,
  defaultSignalText,
  onSendSignal,
  onOpenQrModal,
  citizenUrl,
}: HeroCommandDockProps) {
  const [signalText, setSignalText] = useState(defaultSignalText)
  const [activePreset, setActivePreset] = useState<string>('flood')
  const [triageStepIdx, setTriageStepIdx] = useState(0)
  const reducedMotion = useReducedMotion()

  useEffect(() => {
    if (!isInjecting) {
      setTriageStepIdx(0)
      return
    }
    const timer = window.setInterval(() => {
      setTriageStepIdx((prev) => (prev + 1) % TRIAGE_STEPS.length)
    }, 600)
    return () => window.clearInterval(timer)
  }, [isInjecting])

  const isCritical =
    lastTestResult?.badge === 'COMPOUNDED' || stats.compoundedAlerts > 0

  const hasLiveStream =
    stats.isConnected &&
    stats.latestSignalText &&
    !stats.latestSignalText.includes('Configure Supabase env vars')
  const streamText = hasLiveStream
    ? stats.latestIncidentTitle || stats.latestSignalText
    : 'AWAITING LIVE CITIZEN OR SURGE TELEMETRY'

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!signalText.trim() || isInjecting) return
    void onSendSignal(signalText)
  }

  return (
    <TacticalFrame
      active={isCritical}
      className="relative w-full overflow-hidden rounded-[2px] bg-[#0C0C0E]/85 backdrop-blur-xl"
    >
      {isCritical && <BorderBeam size={120} duration={4.5} colorFrom="#FF4500" />}

      <div className="grid grid-cols-1 divide-y divide-white/[0.08] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Zone 1: Live Telemetry Readout (~33%) */}
        <div className="flex flex-col justify-between p-3.5 lg:col-span-4">
          <div className="grid grid-cols-4 divide-x divide-white/[0.08]">
            {[
              { label: 'ACTIVE', value: stats.activeIncidents, color: 'text-[#F4F4F5]' },
              { label: 'CLUSTERED', value: stats.signalsMerged, color: 'text-[#F4F4F5]' },
              {
                label: 'CRITICAL',
                value: stats.compoundedAlerts,
                color: stats.compoundedAlerts > 0 ? 'text-[#FF4500]' : 'text-[#71717A]',
              },
              {
                label: 'VERIFIED',
                value: stats.resolvedVerified,
                color: stats.resolvedVerified > 0 ? 'text-[#10B981]' : 'text-[#71717A]',
              },
            ].map((item) => (
              <div key={item.label} className="px-2 first:pl-0 last:pr-0">
                <p className="font-mono-kpi text-[9px] tracking-[0.12em] text-[#71717A]">
                  {item.label}
                </p>
                <div className={`mt-0.5 text-2xl font-semibold ${item.color}`}>
                  <NumberTicker value={item.value} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2 font-mono-kpi text-[10px] tracking-[0.1em] text-[#71717A]">
            <span className="truncate">6 RISK LAYERS ARMED · 6 FIELD UNITS TRACKED</span>
            <span
              title={
                stats.isConnected
                  ? 'Supabase Realtime active'
                  : 'Configure Supabase env vars to stream live Realtime'
              }
              className={stats.isConnected ? 'shrink-0 text-[#10B981]' : 'shrink-0 text-[#F4F4F5]'}
            >
              {stats.isConnected ? 'REALTIME' : 'STANDBY · LOCAL MODE'}
            </span>
          </div>
        </div>

        {/* Zone 2: Inline Live Signal Transmitter (~42%) */}
        <div className="flex flex-col justify-between gap-2 p-3.5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {SIGNAL_PRESETS.map((preset) => {
                const selected = activePreset === preset.id
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setActivePreset(preset.id)
                      setSignalText(preset.text)
                    }}
                    className={[
                      'min-h-[44px] rounded-[2px] border px-3 font-mono-kpi text-[10px] tracking-wider transition-colors sm:min-h-[34px]',
                      selected
                        ? 'border-[#FF4500]/60 bg-[#FF4500]/15 text-[#F4F4F5]'
                        : 'border-white/[0.08] bg-[#111113] text-[#71717A] hover:text-[#F4F4F5]',
                    ].join(' ')}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>

            <span
              title={
                stats.isConnected
                  ? 'Supabase Realtime connected'
                  : 'Configure Supabase env vars to stream live Realtime'
              }
              className="inline-flex shrink-0 items-center gap-1.5 font-mono-kpi text-[10px] tracking-wider text-[#71717A]"
            >
              <span
                className={`size-1.5 rounded-full ${
                  stats.isConnected ? 'bg-[#10B981]' : 'bg-[#71717A]'
                }`}
              />
              {stats.isConnected ? 'LIVE' : 'LOCAL'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <div className="flex min-h-[36px] min-w-0 flex-1 items-center gap-2 rounded-[2px] border border-white/[0.1] bg-[#09090B] px-2.5 py-1.5 focus-within:border-white/30">
              <span className="font-mono-kpi text-xs text-[#71717A]">&gt;</span>
              <input
                value={signalText}
                onChange={(e) => setSignalText(e.target.value)}
                placeholder="Transmit live Vizag signal..."
                className="w-full bg-transparent font-mono-kpi text-xs text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none"
              />
            </div>

            <motion.button
              type="submit"
              layout
              disabled={isInjecting || !signalText.trim()}
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-2 rounded-[2px] bg-[#F4F4F5] px-3.5 text-xs font-semibold text-[#09090B] hover:bg-[#F4F4F5]/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isInjecting ? (
                <span className="relative flex size-4 items-center justify-center rounded-full border border-[#09090B]/25">
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-0"
                  >
                    <span className="absolute -top-[2px] left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#FF4500]" />
                  </motion.span>
                </span>
              ) : (
                <PaperPlaneTilt weight="bold" className="size-3.5" />
              )}
              {isInjecting ? 'Triaging...' : 'Transmit'}
            </motion.button>
          </form>

          <AnimatePresence mode="wait">
            {isInjecting ? (
              <motion.div
                key={`triage-step-${triageStepIdx}`}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.16 }}
                className="flex items-center gap-2 font-mono-kpi text-[10px] text-[#FF4500]"
              >
                <span className="size-1.5 animate-pulse rounded-full bg-[#FF4500]" />
                <span className="truncate">{TRIAGE_STEPS[triageStepIdx]}</span>
              </motion.div>
            ) : lastTestResult ? (
              <motion.div
                key={`${lastTestResult.headline}-${lastTestResult.latencyMs}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={SPRING}
                className="flex items-center justify-between gap-2 font-mono-kpi text-[10px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`shrink-0 rounded-[2px] border px-1.5 py-0.5 font-semibold ${VERDICT_BADGE_STYLE[lastTestResult.badge]}`}
                  >
                    {lastTestResult.badge} · P{lastTestResult.priorityScore}
                  </span>
                  <span className="truncate text-[#F4F4F5]">{lastTestResult.headline}</span>
                </div>
                <span className="shrink-0 text-[#71717A]">{lastTestResult.latencyMs}ms</span>
              </motion.div>
            ) : (
              <motion.div
                key="stream-idle"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-2 font-mono-kpi text-[10px] text-[#71717A]"
              >
                <span className="shrink-0 text-[#A1A1AA]">STREAM //</span>
                <span className="truncate">{streamText}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Zone 3: Compact Viewfinder QR Uplink (~25%) */}
        <div className="flex items-center gap-3 p-3.5 lg:col-span-3">
          <div className="relative shrink-0 p-1">
            <span className="pointer-events-none absolute top-0 left-0 size-2 border-t border-l border-white/50" />
            <span className="pointer-events-none absolute top-0 right-0 size-2 border-t border-r border-white/50" />
            <span className="pointer-events-none absolute bottom-0 left-0 size-2 border-b border-l border-white/50" />
            <span className="pointer-events-none absolute right-0 bottom-0 size-2 border-r border-b border-white/50" />

            <div className="relative overflow-hidden bg-white p-1">
              <QRCodeSVG value={citizenUrl} size={74} level="M" bgColor="#FFFFFF" fgColor="#09090B" />
              {!reducedMotion && (
                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 h-[1.5px] bg-[#FF4500]/60"
                  animate={{ top: ['8%', '90%', '8%'] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
                />
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="font-mono-kpi text-[10px] font-medium tracking-[0.12em] text-[#F4F4F5] uppercase">
              JUDGE PHONE UPLINK
            </p>
            <p className="text-[11px] leading-snug text-[#71717A]">
              Scan to submit live citizen telemetry.
            </p>
            <button
              type="button"
              onClick={onOpenQrModal}
              className="tactile-press inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-white/[0.12] bg-[#18181B] px-3 font-mono-kpi text-[10px] font-medium text-[#F4F4F5] hover:border-white/25 sm:min-h-[34px]"
            >
              <CornersOut weight="regular" className="size-3.5 text-[#71717A]" />
              Expand QR
            </button>
          </div>
        </div>
      </div>
    </TacticalFrame>
  )
}
