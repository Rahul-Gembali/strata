import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { foley } from '@/lib/foley'

interface MechanicalStampButtonProps {
  onStamp: () => Promise<void> | void
  idleLabel?: string
  copiedLabel?: string
  className?: string
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  vermilion: boolean
  life: number
  rot: number
}

const SPRING = { type: 'spring' as const, stiffness: 360, damping: 24, mass: 0.7 }

export function MechanicalStampButton({
  onStamp,
  idleLabel = 'COPY LINK',
  copiedLabel = 'COPIED ✓',
  className = '',
}: MechanicalStampButtonProps) {
  const [copied, setCopied] = useState(false)
  const [fusePct, setFusePct] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sparksRef = useRef<Spark[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    let rafId = 0
    let last = performance.now()

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000)
      last = now
      const canvas = canvasRef.current
      if (canvas && sparksRef.current.length > 0) {
        const rect = canvas.getBoundingClientRect()
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
          canvas.width = Math.max(1, Math.round(rect.width * dpr))
          canvas.height = Math.max(1, Math.round(rect.height * dpr))
        }
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.save()
          ctx.scale(dpr, dpr)
          ctx.clearRect(0, 0, rect.width, rect.height)
          const sparks = sparksRef.current
          for (let i = sparks.length - 1; i >= 0; i -= 1) {
            const sp = sparks[i]
            sp.vy += 420 * dt
            sp.vx *= Math.exp(-2.2 * dt)
            sp.x += sp.vx * dt
            sp.y += sp.vy * dt
            sp.rot += 7 * dt
            sp.life -= dt * 1.8
            if (sp.life <= 0) {
              sparks.splice(i, 1)
              continue
            }
            ctx.save()
            ctx.translate(sp.x, sp.y)
            ctx.rotate(sp.rot)
            ctx.globalAlpha = Math.max(0, sp.life)
            ctx.fillStyle = sp.vermilion ? '#FF4500' : '#F4F4F5'
            ctx.fillRect(-sp.size * 0.5, -sp.size * 0.5, sp.size, sp.size)
            ctx.restore()
          }
          ctx.restore()
        }
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [])

  function handleClick() {
    foley.unlock()
    foley.stamp()
    void onStamp()
    setCopied(true)
    setFusePct(100)

    const canvas = canvasRef.current
    if (canvas) {
      const rect = canvas.getBoundingClientRect()
      const ox = rect.width * 0.5
      const oy = rect.height * 0.5
      for (let i = 0; i < 12; i += 1) {
        const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35
        const spd = 75 + Math.random() * 130
        sparksRef.current.push({
          x: ox + (Math.random() - 0.5) * 16,
          y: oy + (Math.random() - 0.5) * 8,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: 2 + Math.random() * 2.5,
          vermilion: i % 2 === 0,
          life: 1,
          rot: Math.random() * Math.PI,
        })
      }
    }

    if (timerRef.current) window.clearInterval(timerRef.current)
    const started = performance.now()
    timerRef.current = window.setInterval(() => {
      const elapsed = performance.now() - started
      const rem = Math.max(0, 1 - elapsed / 1800)
      setFusePct(rem * 100)
      if (rem <= 0) {
        if (timerRef.current) window.clearInterval(timerRef.current)
        setCopied(false)
      }
    }, 40)
  }

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute -inset-4 h-[calc(100%+32px)] w-[calc(100%+32px)]"
      />
      <motion.button
        type="button"
        onClick={handleClick}
        whileTap={{ scale: 0.93 }}
        transition={SPRING}
        style={{ perspective: 400 }}
        className="relative h-7 min-w-[92px] overflow-hidden rounded-[2px] border border-white/[0.16] bg-[#18181B] px-2.5 font-mono-kpi text-[10px] font-semibold tracking-wider text-[#F4F4F5] hover:border-white/30"
      >
        <motion.div
          animate={{ rotateX: copied ? 180 : 0 }}
          transition={SPRING}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative flex h-full w-full items-center justify-center"
        >
          <span style={{ backfaceVisibility: 'hidden' }} className="absolute inset-0 flex items-center justify-center">
            {idleLabel}
          </span>
          <span
            style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg)' }}
            className="absolute inset-0 flex items-center justify-center text-[#FF4500]"
          >
            {copiedLabel}
          </span>
        </motion.div>
        <div
          className="absolute bottom-0 left-0 h-[2px] bg-[#FF4500] transition-[width] duration-75"
          style={{ width: `${fusePct}%` }}
        />
      </motion.button>
    </div>
  )
}
