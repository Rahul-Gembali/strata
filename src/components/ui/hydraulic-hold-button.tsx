import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { foley } from '@/lib/foley'

interface HydraulicHoldButtonProps {
  onConfirm: () => void
  disabled?: boolean
  idleLabel?: string
  holdingLabel?: string
  confirmedLabel?: string
  holdMs?: number
  className?: string
  icon?: React.ReactNode
}

export function HydraulicHoldButton({
  onConfirm,
  disabled = false,
  idleLabel = 'Hold to Reset',
  holdingLabel = 'Charging...',
  confirmedLabel = 'Resetting...',
  holdMs = 750,
  className = '',
  icon,
}: HydraulicHoldButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLSpanElement>(null)
  const onConfirmRef = useRef(onConfirm)
  onConfirmRef.current = onConfirm

  const [displayState, setDisplayState] = useState<'idle' | 'holding' | 'confirmed'>('idle')

  const simRef = useRef({
    holding: false,
    confirmed: false,
    resetTimer: 0,
    p: 0,
    pv: 0,
    kickX: 0,
    kickVx: 0,
    lastTickStep: 0,
  })

  useEffect(() => {
    let rafId = 0
    let last = performance.now()
    const rate = 1000 / Math.max(250, holdMs)

    const tick = (now: number) => {
      const frameDt = Math.min(0.033, Math.max(0.001, (now - last) / 1000))
      last = now
      const s = simRef.current
      const dt = frameDt / 4

      for (let stepIdx = 0; stepIdx < 4; stepIdx += 1) {
        if (s.holding && !s.confirmed) {
          s.pv += (rate - s.pv) * Math.min(1, dt * 8)
          s.p += s.pv * dt

          const tickStep = Math.floor(s.p * 12)
          if (tickStep > s.lastTickStep) {
            s.lastTickStep = tickStep
            foley.click(520 + tickStep * 95, 0.04, 0.011)
          }

          if (s.p >= 1) {
            s.p = 1
            s.pv = 0
            s.holding = false
            s.confirmed = true
            s.resetTimer = 1.6
            s.kickVx += 260
            foley.stamp()
            setDisplayState('confirmed')
            onConfirmRef.current()
          }
        } else if (s.confirmed) {
          s.resetTimer -= dt
          if (s.resetTimer <= 0) {
            s.confirmed = false
            s.pv = -2.2
            setDisplayState('idle')
          }
        } else {
          const f = -210 * s.p - 11.5 * s.pv
          s.pv += f * dt
          s.p += s.pv * dt
          if (s.p < 0) {
            s.p = 0
            if (s.pv < -0.25) {
              s.pv = -s.pv * 0.48
              s.kickVx -= 45
              foley.click(760, 0.035, 0.01)
            } else {
              s.pv = 0
            }
          }
        }

        s.kickVx += (-340 * s.kickX - 18 * s.kickVx) * dt
        s.kickX += s.kickVx * dt
      }

      const clamped = Math.max(0, Math.min(1, s.p))
      if (fillRef.current) {
        fillRef.current.style.width = `${(clamped * 100).toFixed(2)}%`
      }
      if (labelRef.current) {
        labelRef.current.style.color = clamped > 0.52 ? '#FAFAFA' : ''
      }
      if (btnRef.current) {
        let tremorX = 0
        let tremorY = 0
        if (s.holding && clamped > 0.65) {
          const amp = (clamped - 0.65) * 7.5
          tremorX = (Math.random() - 0.5) * amp
          tremorY = (Math.random() - 0.5) * amp
        }
        const scale = s.holding ? 0.985 : 1
        btnRef.current.style.transform = `translate3d(${(s.kickX + tremorX).toFixed(2)}px,${tremorY.toFixed(2)}px,0) scale(${scale})`
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [holdMs])

  function handlePointerDown(e: PointerEvent<HTMLButtonElement>) {
    if (disabled || simRef.current.confirmed) return
    foley.unlock()
    btnRef.current?.setPointerCapture(e.pointerId)
    simRef.current.holding = true
    simRef.current.lastTickStep = 0
    setDisplayState('holding')
    foley.click(640, 0.06)
  }

  function releaseHold(e: PointerEvent<HTMLButtonElement>) {
    const s = simRef.current
    if (!s.holding) return
    s.holding = false
    if (btnRef.current?.hasPointerCapture(e.pointerId)) {
      btnRef.current.releasePointerCapture(e.pointerId)
    }
    if (!s.confirmed) {
      setDisplayState('idle')
      if (s.p > 0.04) {
        s.pv -= 2.6
        foley.boing(0.9)
      }
    }
  }

  return (
    <button
      ref={btnRef}
      type="button"
      data-foley="custom"
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerUp={releaseHold}
      onPointerLeave={releaseHold}
      onPointerCancel={releaseHold}
      className={[
        'relative inline-flex min-h-[34px] select-none items-center justify-center gap-1.5 overflow-hidden rounded-[2px] border border-white/[0.12] bg-[#18181B] px-3 text-xs font-medium text-[#A1A1AA] hover:border-white/25 hover:text-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-40',
        className,
      ].join(' ')}
    >
      <div
        ref={fillRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-0 bg-[#FF4D00]"
      />
      <span ref={labelRef} className="relative z-10 inline-flex items-center gap-1.5">
        {icon}
        {displayState === 'confirmed'
          ? confirmedLabel
          : displayState === 'holding'
            ? holdingLabel
            : idleLabel}
      </span>
    </button>
  )
}
