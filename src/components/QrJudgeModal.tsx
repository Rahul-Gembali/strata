import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { QrCode, ShieldCheck, UserCircle } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MechanicalStampButton } from '@/components/ui/mechanical-stamp-button'
import { TacticalFrame } from '@/components/ui/tactical-frame'

interface QrJudgeModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  citizenUrl: string
  responderUrl: string
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function QrJudgeModal({
  open,
  onOpenChange,
  citizenUrl,
  responderUrl,
}: QrJudgeModalProps) {
  const [target, setTarget] = useState<'citizen' | 'responder'>('citizen')

  const activeUrl = target === 'citizen' ? citizenUrl : responderUrl

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeUrl)
    } catch {
      // Clipboard may be unavailable in non-HTTPS contexts
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-0 bg-transparent p-0 text-[#F4F4F5] shadow-none sm:max-w-md">
        <TacticalFrame className="w-full min-w-0 rounded-[2px] bg-[#111113] p-4">
          <DialogHeader className="space-y-1.5 border-b border-white/[0.08] pb-3">
            <DialogTitle className="flex items-center gap-2 font-heading text-sm font-semibold tracking-wide text-[#F4F4F5]">
              <QrCode weight="regular" className="size-4 text-[#FF4500]" />
              OPTICAL VIEWFINDER // MOBILE UPLINK
            </DialogTitle>
            <DialogDescription className="font-mono-kpi text-[11px] text-[#71717A]">
              Scan to open on phone. Live telemetry syncs directly to Command Center.
            </DialogDescription>
          </DialogHeader>

          {/* Spring-Animated 2-Mode Toggle */}
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-[2px] border border-white/[0.08] bg-[#09090B] p-1">
            {[
              { id: 'citizen' as const, label: 'Citizen Reporter', icon: UserCircle },
              { id: 'responder' as const, label: 'Field Responder', icon: ShieldCheck },
            ].map(({ id, label, icon: Icon }) => {
              const active = target === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTarget(id)}
                  className={[
                    'relative flex items-center justify-center gap-1.5 rounded-[2px] px-2.5 py-1.5 text-xs font-medium transition-colors',
                    active ? 'text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]',
                  ].join(' ')}
                >
                  {active && (
                    <motion.span
                      layoutId="qr-mode-pill"
                      transition={SPRING}
                      className="absolute inset-0 rounded-[2px] border border-white/[0.16] bg-[#18181B]"
                    >
                      <span className="absolute bottom-0 left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-[#FF4500]" />
                    </motion.span>
                  )}
                  <Icon weight={active ? 'duotone' : 'regular'} className="relative z-10 size-3.5" />
                  <span className="relative z-10">{label}</span>
                </button>
              )
            })}
          </div>

          {/* 200px Viewfinder-Bracketed QR Code */}
          <div className="mt-3 flex flex-col items-center gap-3 rounded-[2px] border border-white/[0.08] bg-[#09090B] p-5">
            <div className="relative p-2">
              <span className="pointer-events-none absolute top-0 left-0 size-3.5 border-t border-l border-white/50" />
              <span className="pointer-events-none absolute top-0 right-0 size-3.5 border-t border-r border-white/50" />
              <span className="pointer-events-none absolute bottom-0 left-0 size-3.5 border-b border-l border-white/50" />
              <span className="pointer-events-none absolute right-0 bottom-0 size-3.5 border-r border-b border-white/50" />
              <div className="bg-white p-2.5">
                <QRCodeSVG value={activeUrl} size={200} level="M" bgColor="#FFFFFF" fgColor="#09090B" />
              </div>
            </div>

            <div className="flex w-full min-w-0 items-center justify-between gap-2 rounded-[2px] border border-white/[0.08] bg-[#111113] px-2.5 py-1.5">
              <span className="min-w-0 flex-1 truncate font-mono-kpi text-[11px] text-[#71717A]">{activeUrl}</span>
              <MechanicalStampButton onStamp={handleCopy} idleLabel="COPY LINK" copiedLabel="COPIED ✓" />
            </div>
          </div>
        </TacticalFrame>
      </DialogContent>
    </Dialog>
  )
}
