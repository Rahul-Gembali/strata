import { useState, type ChangeEvent } from 'react'
import { Camera, CheckCircle, Crosshair, Lock, ShieldCheck, Warning } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { HydraulicHoldButton } from '@/components/ui/hydraulic-hold-button'
import type { ActiveFieldTask } from '@/features/field/useFieldOps'
import { foley } from '@/lib/foley'
import { distanceMeters } from '@/lib/triageMath'

interface ResponderProofGateProps {
  task: ActiveFieldTask
  updating: boolean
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

export function ResponderProofGate({
  task,
  updating,
  onCompressFile,
  onCaptureDemoPhoto,
  onSubmitClosure,
}: ResponderProofGateProps) {
  const [beforeUrl, setBeforeUrl] = useState('')
  const [afterUrl, setAfterUrl] = useState('')
  const [coords, setCoords] = useState({ lat: task.incident.lat + 0.0001, lng: task.incident.lng })
  const [gateError, setGateError] = useState<string | null>(null)
  const [closureRecorded, setClosureRecorded] = useState(false)

  const distMeters = Math.round(distanceMeters(coords.lat, coords.lng, task.incident.lat, task.incident.lng))
  const geoLocked = distMeters <= 150
  const passedCount = (beforeUrl ? 1 : 0) + (afterUrl ? 1 : 0) + (geoLocked ? 1 : 0)
  const allChecksPass = passedCount === 3

  async function handleFile(e: ChangeEvent<HTMLInputElement>, setter: (v: string) => void) {
    const file = e.target.files?.[0]
    if (!file) return
    setter(await onCompressFile(file))
  }

  function handleRealGps() {
    foley.unlock()
    foley.click(920, 0.05)
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      setGateError(null)
    })
  }

  async function handleClose() {
    setGateError(null)
    const res = await onSubmitClosure({
      task,
      beforeProofDataUrl: beforeUrl,
      afterProofDataUrl: afterUrl,
      lat: coords.lat,
      lng: coords.lng,
    })
    if (res.ok) {
      setClosureRecorded(true)
    } else if (res.error) {
      setGateError(res.error)
    }
  }

  const isLocalOffline = typeof navigator !== 'undefined' && !navigator.onLine

  return (
    <div className="space-y-3 rounded-[2px] border border-white/[0.08] bg-[#09090B] p-3">
      {/* Goal-Gradient Progress Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-kpi text-[11px] font-semibold tracking-wider text-[#F4F4F5] uppercase">
            Closed-Loop Proof Gate
          </span>
          <span
            className={`font-mono-kpi text-[10px] font-semibold ${
              allChecksPass ? 'text-[#10B981]' : 'text-[#F59E0B]'
            }`}
          >
            {passedCount}/3 GATES VERIFIED
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((stepIdx) => {
            const filled = stepIdx < passedCount
            return (
              <div key={stepIdx} className="h-1.5 overflow-hidden bg-white/[0.08]">
                <motion.div
                  initial={false}
                  animate={{ width: filled ? '100%' : '0%' }}
                  transition={SPRING}
                  className={`h-full ${allChecksPass ? 'bg-[#10B981]' : 'bg-[#F4F4F5]'}`}
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Gate Status Chips */}
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { label: 'BEFORE PHOTO', ok: Boolean(beforeUrl), bad: false },
          { label: 'AFTER PHOTO', ok: Boolean(afterUrl), bad: false },
          { label: `GEO ${distMeters}M`, ok: geoLocked, bad: !geoLocked },
        ].map((chk) => (
          <div
            key={chk.label}
            className={[
              'flex items-center gap-1 rounded-[2px] border px-2 py-1.5 font-mono-kpi text-[10px]',
              chk.ok
                ? 'border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981]'
                : chk.bad
                  ? 'border-[#FF4500]/50 bg-[#FF4500]/15 text-[#FF4500]'
                  : 'border-white/[0.1] bg-[#111113] text-[#71717A]',
            ].join(' ')}
          >
            <CheckCircle weight={chk.ok ? 'duotone' : 'regular'} className="size-3 shrink-0" />
            <span className="truncate">{chk.label}</span>
          </div>
        ))}
      </div>

      {/* Before / After Viewfinder Slots */}
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          { tag: 'BEFORE', url: beforeUrl, setUrl: setBeforeUrl, btn: 'Capture Before (Demo)' },
          { tag: 'AFTER', url: afterUrl, setUrl: setAfterUrl, btn: 'Capture After (Demo)' },
        ].map((slot) => (
          <div key={slot.tag} className="space-y-2 rounded-[2px] border border-white/[0.08] bg-[#111113] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-kpi text-[10px] tracking-wider text-[#A1A1AA]">
                {slot.tag} PHOTO
              </span>
              <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-[2px] border border-white/[0.1] bg-[#09090B] px-2.5 font-mono-kpi text-[10px] text-[#F4F4F5] hover:border-white/25">
                <Camera className="size-3.5 text-[#A1A1AA]" /> Camera
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleFile(e, slot.setUrl)}
                  className="hidden"
                />
              </label>
            </div>

            {slot.url ? (
              <div className="relative p-1">
                <span className="pointer-events-none absolute top-0 left-0 size-2 border-t border-l border-white/45" />
                <span className="pointer-events-none absolute top-0 right-0 size-2 border-t border-r border-white/45" />
                <span className="pointer-events-none absolute bottom-0 left-0 size-2 border-b border-l border-white/45" />
                <span className="pointer-events-none absolute right-0 bottom-0 size-2 border-r border-b border-white/45" />
                <img src={slot.url} alt={slot.tag} className="h-20 w-full object-cover" />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  foley.unlock()
                  foley.click(960, 0.045)
                  slot.setUrl(onCaptureDemoPhoto(slot.tag, task.incident.title))
                }}
                className="tactile-press min-h-[44px] w-full rounded-[2px] border border-white/[0.1] bg-[#09090B] px-3 text-xs font-medium text-[#F4F4F5] hover:border-white/25"
              >
                {slot.btn}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* GPS Geo-Lock Controls */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleRealGps}
          className="tactile-press inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-white/[0.12] bg-[#111113] px-3 font-mono-kpi text-[11px] text-[#F4F4F5] hover:border-white/25"
        >
          <Crosshair className="size-3.5 text-[#A1A1AA]" /> Use Real GPS
        </button>
        <button
          type="button"
          onClick={() => {
            foley.unlock()
            foley.click(1040, 0.045)
            setCoords({ lat: task.incident.lat + 0.00011, lng: task.incident.lng })
            setGateError(null)
          }}
          className="tactile-press min-h-[44px] rounded-[2px] border border-[#10B981]/35 bg-[#10B981]/10 px-3 font-mono-kpi text-[11px] text-[#10B981]"
        >
          Lock On-Site (12m)
        </button>
        <button
          type="button"
          onClick={() => {
            foley.unlock()
            foley.click(540, 0.045)
            setCoords({ lat: task.incident.lat + 0.0038, lng: task.incident.lng })
            setGateError('Responder is ~420m off-site. Paper closure blocked.')
          }}
          className="tactile-press min-h-[44px] rounded-[2px] border border-[#FF4500]/40 bg-[#FF4500]/10 px-3 font-mono-kpi text-[11px] text-[#FF4500]"
        >
          Test Off-Site Block (420m)
        </button>
      </div>

      {gateError && (
        <div className="flex items-center gap-2 rounded-[2px] border border-[#FF4500]/45 bg-[#FF4500]/10 px-3 py-2 text-xs text-[#FF4500]">
          <Warning weight="bold" className="size-4 shrink-0" />
          {gateError}
        </div>
      )}

      {/* Peak-End Closure Confirmation or Hydraulic Hold-to-Seal */}
      <AnimatePresence mode="wait">
        {closureRecorded ? (
          <motion.div
            key="closure-recorded"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SPRING}
            className={[
              'rounded-[2px] border px-3.5 py-3 font-mono-kpi text-xs font-semibold',
              isLocalOffline
                ? 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#F59E0B]'
                : 'border-[#10B981]/45 bg-[#10B981]/10 text-[#10B981]',
            ].join(' ')}
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck weight="duotone" className="size-4" />
              {isLocalOffline
                ? 'QUEUED IN DEAD ZONE — ZERO DATA LOSS'
                : 'GEO-LOCKED CLOSURE RECORDED'}
            </span>
          </motion.div>
        ) : !allChecksPass ? (
          <div
            key="closure-blocked"
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[2px] border border-white/[0.08] bg-[#111113] px-3 font-mono-kpi text-[11px] font-semibold text-[#71717A]"
          >
            <Lock weight="bold" className="size-3.5" />
            PAPER CLOSURE BLOCKED — COMPLETE ALL 3 GATES
          </div>
        ) : (
          <motion.div
            key="closure-ready"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING}
          >
            <HydraulicHoldButton
              disabled={updating}
              onConfirm={() => void handleClose()}
              idleLabel={
                isLocalOffline
                  ? 'Hold to Queue Offline Closure'
                  : 'Hold to Seal Verified Ground Closure'
              }
              holdingLabel="Sealing Geo-Lock..."
              confirmedLabel="Closure Sealed ✓"
              className="min-h-[48px] w-full border-[#10B981]/45 text-xs font-semibold text-[#10B981]"
              icon={<ShieldCheck weight="bold" className="size-4" />}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
