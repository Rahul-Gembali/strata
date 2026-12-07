import { useEffect, useRef } from 'react'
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
  orange: boolean
  life: number
  rot: number
}

export function MechanicalStampButton({
  onStamp,
  idleLabel = 'COPY LINK',
  copiedLabel = 'COPIED ✓',
  className = '',
}: MechanicalStampButtonProps) {
  const btnRef = useRef<HTMLButtonElement>(null)
  const cylRef = useRef<HTMLDivElement>(null)
  const fuseRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const onStampRef = useRef(onStamp)
  onStampRef.current = onStamp

  const simRef = useRef({
    copied: false,
    timer: 0,
    scale: 1,
    scaleV: 0,
    rotX: 0,
    rotVx: 0,
    sparks: [] as Spark[],
  })

  useEffect(() => {
    let rafId = 0
    let last = performance.now()

    const tick = (now: number) => {
      const frameDt = Math.min(0.033, Math.max(0.001, (now - last) / 1000))
      last = now
      const s = simRef.current
      const dt = frameDt / 4

      for (let stepIdx = 0; stepIdx < 4; stepIdx += 1) {
        if (s.copied) {
          s.timer -= dt
          if (s.timer <= 0) {
            s.copied = false
            s.timer = 0
          }
        }
        s.scaleV += (-360 * (s.scale - 1) - 16 * s.scaleV) * dt
        s.scale += s.scaleV * dt

        const targetRot = s.copied ? 180 : 0
        s.rotVx += (-220 * (s.rotX - targetRot) - 14 * s.rotVx) * dt
        s.rotX += s.rotVx * dt

        for (let i = s.sparks.length - 1; i >= 0; i -= 1) {
          const sp = s.sparks[i]
          sp.vy += 420 * dt
          sp.vx *= Math.exp(-2.2 * dt)
          sp.x += sp.vx * dt
          sp.y += sp.vy * dt
          sp.rot += 7 * dt
          sp.life -= dt * 1.65
          if (sp.life <= 0) s.sparks.splice(i, 1)
        }
      }

      if (btnRef.current) btnRef.current.style.transform = `scale(${s.scale.toFixed(4)})`
      if (cylRef.current) cylRef.current.style.transform = `rotateX(${s.rotX.toFixed(2)}deg)`
      if (fuseRef.current) {
        fuseRef.current.style.width = s.copied ? `${((s.timer / 2.0) * 100).toFixed(1)}%` : '0%'
      }

      const canvas = canvasRef.current
      if (canvas) {
        const rect = canvas.getBoundingClientRect()
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const cw = Math.max(1, Math.round(rect.width * dpr))
        const ch = Math.max(1, Math.round(rect.height * dpr))
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw
          canvas.height = ch
        }
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.save()
          ctx.scale(dpr, dpr)
          ctx.clearRect(0, 0, rect.width, rect.height)
          for (const sp of s.sparks) {
            ctx.save()
            ctx.translate(sp.x, sp.y)
            ctx.rotate(sp.rot)
            ctx.globalAlpha = Math.max(0, sp.life)
            ctx.fillStyle = sp.orange ? '#FF4D00' : '#F4F4F5'
            ctx.fillRect(-sp.size * 0.5, -sp.size * 0.5, sp.size, sp.size)
            ctx.restore()
          }
          ctx.restore()
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  function handleClick() {
    foley.unlock()
    foley.stamp()
    void onStampRef.current()

    const s = simRef.current
    s.copied = true
    s.timer = 2.0
    s.scaleV -= 6.2
    s.rotVx += 420

    const canvas = canvasRef.current
    if (canvas) {
      const rect = canvas.getBoundingClientRect()
      const ox = rect.width * 0.5
      const oy = rect.height * 0.5
      for (let i = 0; i < 14; i += 1) {
        const ang = (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.4
        const spd = 95 + Math.random() * 170
        s.sparks.push({
          x: ox + (Math.random() - 0.5) * 24,
          y: oy + (Math.random() - 0.5) * 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          size: 2.5 + Math.random() * 3,
          orange: i % 3 === 0,
          life: 1,
          rot: Math.random() * Math.PI,
        })
      }
    }
  }

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute -inset-6 h-[calc(100%+48px)] w-[calc(100%+48px)]"
      />
      <button
        ref={btnRef}
        type="button"
        data-foley="custom"
        onClick={handleClick}
        style={{ perspective: 400 }}
        className="relative h-7 min-w-[92px] overflow-hidden rounded-[2px] border border-white/[0.16] bg-[#18181B] px-2.5 font-mono-kpi text-[10px] font-semibold tracking-wider text-[#F4F4F5] hover:border-white/30"
      >
        <div
          ref={cylRef}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative flex h-full w-full items-center justify-center"
        >
          <span style={{ backfaceVisibility: 'hidden' }} className="absolute inset-0 flex items-center justify-center">
            {idleLabel}
          </span>
          <span
            style={{ backfaceVisibility: 'hidden', transform: 'rotateX(180deg)' }}
            className="absolute inset-0 flex items-center justify-center text-[#FF4D00]"
          >
            {copiedLabel}
          </span>
        </div>
        <div ref={fuseRef} className="absolute bottom-0 left-0 h-[2px] w-0 bg-[#FF4D00]" />
      </button>
    </div>
  )
}
