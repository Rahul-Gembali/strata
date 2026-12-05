import { ArrowsClockwise, CloudSlash, WifiHigh } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { Label } from '@/components/ui/label'
import { NumberTicker } from '@/components/ui/number-ticker'
import { Switch } from '@/components/ui/switch'
import { TacticalFrame } from '@/components/ui/tactical-frame'
import { foley } from '@/lib/foley'

interface OfflineStatusBannerProps {
  isOffline: boolean
  isDeadZoneSimulated: boolean
  queuedCount: number
  isSyncing: boolean
  onToggleDeadZone: (value: boolean) => void
  onSyncNow: () => void
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function OfflineStatusBanner({
  isOffline,
  isDeadZoneSimulated,
  queuedCount,
  isSyncing,
  onToggleDeadZone,
  onSyncNow,
}: OfflineStatusBannerProps) {
  return (
    <TacticalFrame
      className={[
        'rounded-[2px] bg-[#111113] px-3.5 py-2.5 transition-colors',
        isOffline ? 'border-[#F59E0B]/50' : 'border-white/[0.08]',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 font-mono-kpi text-[11px] font-medium">
            <span
              className={`size-1.5 rounded-full ${
                isOffline ? 'animate-pulse bg-[#F59E0B]' : 'animate-pulse bg-[#10B981]'
              }`}
            />
            {isOffline ? (
              <span className="inline-flex items-center gap-1.5 text-[#F59E0B]">
                <CloudSlash weight="duotone" className="size-3.5" />
                DEAD ZONE · LOCAL QUEUE
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#10B981]">
                <WifiHigh weight="duotone" className="size-3.5" />
                ONLINE · UPLINK READY
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 rounded-[2px] border border-white/[0.08] bg-[#09090B] px-2 py-0.5 font-mono-kpi text-[10px] text-[#F4F4F5]">
            <NumberTicker value={queuedCount} />
            <span className="text-[#71717A]">QUEUED</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isOffline && queuedCount > 0 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={SPRING}
              disabled={isSyncing}
              onClick={() => {
                foley.unlock()
                foley.click(1080, 0.05)
                onSyncNow()
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] bg-[#F4F4F5] px-3 text-xs font-semibold text-[#09090B] hover:bg-[#F4F4F5]/90 disabled:opacity-50"
            >
              <ArrowsClockwise className={`size-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing...' : 'Sync Now'}
            </motion.button>
          )}

          <label
            htmlFor="dead-zone-switch"
            className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[2px] border border-white/[0.08] bg-[#09090B] px-3"
          >
            <Switch
              id="dead-zone-switch"
              checked={isDeadZoneSimulated}
              onCheckedChange={(checked) => {
                foley.unlock()
                foley.click(checked ? 620 : 940, 0.05)
                onToggleDeadZone(checked)
              }}
            />
            <Label htmlFor="dead-zone-switch" className="cursor-pointer font-mono-kpi text-[11px] text-[#F4F4F5]">
              Simulate Dead Zone
            </Label>
          </label>
        </div>
      </div>
    </TacticalFrame>
  )
}
