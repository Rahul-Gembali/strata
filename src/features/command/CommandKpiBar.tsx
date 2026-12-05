import { NumberTicker } from '@/components/ui/number-ticker'
import type { RealtimeConnectionStatus } from '@/features/command/useCommandCenter'

interface CommandKpiBarProps {
  loading: boolean
  activeCount: number
  compoundedCount: number
  totalSignalsMerged: number
  availableUnits: number
  realtimeStatus: RealtimeConnectionStatus
}

const STATUS_META: Record<
  RealtimeConnectionStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  live: {
    label: 'REALTIME SYNC',
    dotClass: 'bg-[#10B981] animate-pulse',
    textClass: 'text-[#10B981]',
  },
  connecting: {
    label: 'CONNECTING...',
    dotClass: 'bg-[#F59E0B] animate-pulse',
    textClass: 'text-[#F59E0B]',
  },
  standby: {
    label: 'LOCAL STANDBY',
    dotClass: 'bg-[#71717A]',
    textClass: 'text-[#71717A]',
  },
  error: {
    label: 'SYNC RETRYING',
    dotClass: 'bg-[#FF4500]',
    textClass: 'text-[#FF4500]',
  },
}

export function CommandKpiBar({
  loading,
  activeCount,
  compoundedCount,
  totalSignalsMerged,
  availableUnits,
  realtimeStatus,
}: CommandKpiBarProps) {
  const statusMeta = STATUS_META[realtimeStatus]

  const items = [
    {
      label: 'ACTIVE INCIDENTS',
      value: activeCount,
      accent: 'text-[#F4F4F5]',
      critical: false,
    },
    {
      label: 'COMPOUNDED CRITICAL',
      value: compoundedCount,
      accent: compoundedCount > 0 ? 'text-[#FF4500]' : 'text-[#71717A]',
      critical: compoundedCount > 0,
    },
    {
      label: 'SIGNALS CLUSTERED',
      value: totalSignalsMerged,
      accent: 'text-[#F4F4F5]',
      critical: false,
    },
    {
      label: 'UNITS READY',
      value: availableUnits,
      accent: availableUnits > 0 ? 'text-[#10B981]' : 'text-[#71717A]',
      critical: false,
    },
  ]

  return (
    <div className="flex min-h-[44px] w-full flex-wrap items-center justify-between border-b border-white/[0.08] bg-[#09090B]">
      <div className="grid flex-1 grid-cols-2 divide-x divide-white/[0.08] sm:flex sm:items-stretch">
        {items.map((item) => (
          <div
            key={item.label}
            className={[
              'flex items-center gap-2.5 px-4 py-2',
              item.critical ? 'border-t-2 border-t-[#FF4500] bg-[#FF4500]/[0.05]' : '',
            ].join(' ')}
          >
            {loading ? (
              <span className="inline-block h-5 w-8 animate-pulse rounded-[2px] bg-white/10" />
            ) : (
              <span className={`text-lg font-semibold ${item.accent}`}>
                <NumberTicker value={item.value} />
              </span>
            )}
            <span className="font-mono-kpi text-[10px] tracking-[0.12em] text-[#71717A]">
              {item.label}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 border-l border-white/[0.08] px-4 py-2 font-mono-kpi text-[10px] tracking-[0.12em]">
        <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
        <span className={statusMeta.textClass}>{statusMeta.label}</span>
      </div>
    </div>
  )
}
