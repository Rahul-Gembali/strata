import { useEffect, useRef, type PointerEvent } from 'react'
import { foley } from '@/lib/foley'
import { themeEngine } from '@/lib/themeEngine'

export function EclipseThemeToggle() {
  const wellRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simRef = useRef({
    angle: themeEngine.getIsDark() ? Math.PI : 0,
    omega: 0,
    dragging: false,
    lastAngle: 0,
    dragDelta: 0,
    estOmega: 0,
    lastTargetDark: themeEngine.getIsDark(),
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
        const isDark = themeEngine.target >= 0.5
        if (isDark !== s.lastTargetDark) {
          s.lastTargetDark = isDark
          if (!s.dragging) s.omega += (isDark ? 1 : -1) * 8.5
        }
        if (!s.dragging) {
          const baseTarget = isDark ? Math.PI : 0
          const turns = Math.round((s.angle - baseTarget) / (Math.PI * 2))
          const target = baseTarget + turns * Math.PI * 2
          const torque = -185 * (s.angle - target) - 12.5 * s.omega
          s.omega += torque * dt
          s.angle += s.omega * dt
        }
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
          const w = rect.width
          const h = rect.height
          const cx = w * 0.5
          const cy = h * 0.5
          const armR = w * 0.27
          const t = themeEngine.t
          const ink = t > 0.5 ? '#F4F4F5' : '#0A0A0B'
          const muted = '#71717A'
          const surface = t > 0.5 ? '#111113' : '#FFFFFF'

          ctx.save()
          ctx.scale(dpr, dpr)
          ctx.clearRect(0, 0, w, h)

          // Center pivot
          ctx.beginPath()
          ctx.arc(cx, cy, 2, 0, Math.PI * 2)
          ctx.fillStyle = muted
          ctx.fill()

          const cosA = Math.cos(s.angle)
          const sinA = Math.sin(s.angle)
          const sunX = cx - cosA * armR
          const sunY = cy - sinA * 6
          const moonX = cx + cosA * armR
          const moonY = cy + sinA * 6

          ctx.beginPath()
          ctx.moveTo(sunX, sunY)
          ctx.lineTo(moonX, moonY)
          ctx.strokeStyle = muted
          ctx.lineWidth = 1.1
          ctx.stroke()

          // Sun disc
          const sunR = 5.2 * (0.85 + 0.25 * Math.max(0, cosA))
          ctx.beginPath()
          ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2)
          ctx.fillStyle = ink
          ctx.fill()

          // Moon disc with #FF4D00 eclipse corona
          const moonR = 5.4 * (0.85 + 0.25 * Math.max(0, -cosA))
          if (t > 0.05) {
            ctx.beginPath()
            ctx.arc(moonX, moonY, moonR + 2, 0, Math.PI * 2)
            ctx.strokeStyle = `rgba(255, 77, 0, ${(t * 0.92).toFixed(3)})`
            ctx.lineWidth = 1.5
            ctx.stroke()
          }
          ctx.beginPath()
          ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2)
          ctx.fillStyle = surface
          ctx.fill()
          ctx.strokeStyle = ink
          ctx.lineWidth = 1.25
          ctx.stroke()

          ctx.beginPath()
          ctx.arc(moonX + 2.2, moonY - 0.8, moonR * 0.72, 0, Math.PI * 2)
          ctx.fillStyle = ink
          ctx.fill()

          ctx.restore()
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  function pointerAngle(e: PointerEvent<HTMLDivElement>) {
    const rect = wellRef.current!.getBoundingClientRect()
    return Math.atan2(e.clientY - (rect.top + rect.height * 0.5), e.clientX - (rect.left + rect.width * 0.5))
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    foley.unlock()
    wellRef.current?.setPointerCapture(e.pointerId)
    const s = simRef.current
    s.dragging = true
    s.lastAngle = pointerAngle(e)
    s.dragDelta = 0
    s.estOmega = 0
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const s = simRef.current
    if (!s.dragging) return
    const a = pointerAngle(e)
    let da = a - s.lastAngle
    while (da > Math.PI) da -= Math.PI * 2
    while (da < -Math.PI) da += Math.PI * 2
    s.lastAngle = a
    s.dragDelta += Math.abs(da)
    s.angle += da
    s.estOmega = s.estOmega * 0.6 + da * 60 * 0.4
    s.omega = s.estOmega
  }

  function endDrag(e: PointerEvent<HTMLDivElement>) {
    const s = simRef.current
    if (!s.dragging) return
    s.dragging = false
    if (wellRef.current?.hasPointerCapture(e.pointerId)) {
      wellRef.current.releasePointerCapture(e.pointerId)
    }
    const rect = wellRef.current!.getBoundingClientRect()
    const cx = rect.left + rect.width * 0.5
    const cy = rect.top + rect.height * 0.5

    if (s.dragDelta < 0.14) {
      const nextDark = themeEngine.target < 0.5
      themeEngine.setDark(nextDark, cx, cy)
      s.omega += (nextDark ? 1 : -1) * 14.5
      foley.latch(nextDark)
    } else {
      const proj = s.angle + s.estOmega * 0.09
      const norm = ((proj % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      const nextDark = norm > Math.PI * 0.5 && norm < Math.PI * 1.5
      if (nextDark !== (themeEngine.target >= 0.5)) {
        themeEngine.setDark(nextDark, cx, cy)
        foley.latch(nextDark)
      } else {
        foley.click(860, 0.05)
      }
      s.omega = s.estOmega * 0.85
    }
  }

  return (
    <div
      ref={wellRef}
      data-foley="custom"
      role="button"
      tabIndex={0}
      aria-label="Solar Eclipse Day/Night Switch"
      title="Click or spin Solar Eclipse pendulum to toggle Light/Dark mode"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="h-8 w-[74px] shrink-0 cursor-grab touch-none overflow-hidden rounded-full border border-white/[0.12] bg-[#111113] active:cursor-grabbing"
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  )
}

export function ThemeWaveOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let rafId = 0

    const tick = () => {
      const canvas = canvasRef.current
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const w = window.innerWidth
        const h = window.innerHeight
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr)
          canvas.height = Math.round(h * dpr)
        }
        const ctx = canvas.getContext('2d')
        if (ctx) {
          ctx.save()
          ctx.scale(dpr, dpr)
          ctx.clearRect(0, 0, w, h)
          for (const wv of themeEngine.waves) {
            const a = Math.max(0, wv.alpha)
            const grad = ctx.createRadialGradient(wv.x, wv.y, 0, wv.x, wv.y, wv.r)
            if (wv.toDark) {
              grad.addColorStop(0, `rgba(255, 77, 0, ${(a * 0.14).toFixed(3)})`)
              grad.addColorStop(0.45, `rgba(10, 10, 11, ${(a * 0.12).toFixed(3)})`)
              grad.addColorStop(1, 'rgba(10, 10, 11, 0)')
            } else {
              grad.addColorStop(0, `rgba(250, 250, 250, ${(a * 0.28).toFixed(3)})`)
              grad.addColorStop(0.5, `rgba(250, 250, 250, ${(a * 0.1).toFixed(3)})`)
              grad.addColorStop(1, 'rgba(250, 250, 250, 0)')
            }
            ctx.fillStyle = grad
            ctx.fillRect(0, 0, w, h)
          }
          ctx.restore()
        }
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9990] h-screen w-screen"
    />
  )
}
