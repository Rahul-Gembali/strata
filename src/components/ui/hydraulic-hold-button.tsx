import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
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
  holdingLabel = 'Hold...',
  confirmedLabel = 'Resetting...',
  holdMs = 650,
  className = '',
  icon,
}: HydraulicHoldButtonProps) {
  const [progress, setProgress] = useState(0)
  const [holding, setHolding] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const rafRef = useRef<number>(0)
  const startRef = useRef<number>(0)
  const lastStepRef = useRef<number>(0)

  useEffect(() => {
    if (!holding) return

    const tick = (now: number) => {
      const elapsed = now - startRef.current
      const pct = Math.min(1, elapsed / holdMs)
      setProgress(pct)

      const step = Math.floor(pct * 8)
      if (step > lastStepRef.current) {
        lastStepRef.current = step
        foley.click(540 + step * 90, 0.035, 0.012)
      }

      if (pct >= 1) {
        setHolding(false)
        setConfirmed(true)
        foley.stamp()
        onConfirm()
        window.setTimeout(() => {
          setConfirmed(false)
          setProgress(0)
        }, 900)
        return
      }
      rafRef.current = window.requestAnimationFrame(tick)
    }

    rafRef.current = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafRef.current)
  }, [holding, holdMs, onConfirm])

  function handlePointerDown() {
    if (disabled || confirmed) return
    foley.unlock()
    foley.click(640, 0.05)
    startRef.current = performance.now()
    lastStepRef.current = 0
    setHolding(true)
  }

  function handleRelease() {
    if (!holding) return
    setHolding(false)
    if (progress < 1) {
      foley.boing(0.92)
      setProgress(0)
    }
  }

  return (
    <motion.button
      type="button"
      disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerUp={handleRelease}
      onPointerLeave={handleRelease}
      onPointerCancel={handleRelease}
      animate={{ scale: holding ? 0.97 : 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      className={[
        'relative inline-flex min-h-[34px] select-none items-center justify-center gap-1.5 overflow-hidden rounded-[2px] border border-white/[0.12] bg-[#18181B] px-3 text-xs font-medium text-[#A1A1AA] hover:border-white/25 hover:text-[#F4F4F5] disabled:cursor-not-allowed disabled:opacity-40',
        className,
      ].join(' ')}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-[#FF4500] transition-[width] duration-75"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
      <span
        className={`relative z-10 inline-flex items-center gap-1.5 ${
          progress > 0.52 || confirmed ? 'text-white' : ''
        }`}
      >
        {icon}
        {confirmed ? confirmedLabel : holding ? holdingLabel : idleLabel}
      </span>
    </motion.button>
  )
}
