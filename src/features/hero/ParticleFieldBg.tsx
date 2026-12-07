import { useEffect, useRef } from 'react'

interface ParticleFieldBgProps {
  pulseTrigger?: number
}

interface AmbientParticle {
  x: number
  y: number
  vx: number
  vy: number
  baseVx: number
  baseVy: number
  alpha: number
  size: number
}

interface ClusterTrajectory {
  startX: number
  startY: number
  ctrlX: number
  ctrlY: number
  targetIdx: number
  progress: number
  speed: number
  quarantined: boolean
}

interface Shockwave {
  x: number
  y: number
  radius: number
  maxRadius: number
  alpha: number
}

const RADAR_NODES = [
  { label: 'MADDILAPALEM · 33KV', angle: -0.75, distRatio: 0.36, critical: true },
  { label: 'KGH HOSPITAL · BUFFER', angle: 2.35, distRatio: 0.58, critical: false },
  { label: 'JAGADAMBA · FLOOD POCKET', angle: 0.55, distRatio: 0.66, critical: false },
  { label: 'BEACH RD · OUTFALL', angle: -2.25, distRatio: 0.82, critical: false },
  { label: 'MVP COLONY · SCHOOL', angle: 1.48, distRatio: 0.9, critical: false },
] as const

const PARTICLE_COUNT = 210
const CURSOR_RADIUS = 140

export function ParticleFieldBg({ pulseTrigger = 0 }: ParticleFieldBgProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wavesRef = useRef<Shockwave[]>([])
  const nodeFlashRef = useRef(0)
  const sizeRef = useRef({ width: 1280, height: 720 })

  useEffect(() => {
    if (pulseTrigger <= 0) return
    const { width, height } = sizeRef.current
    const cx = width * 0.68
    const cy = height * 0.4
    const maxR = Math.min(width * 0.24, height * 0.34)
    const node = RADAR_NODES[0]
    const nx = cx + Math.cos(node.angle) * maxR * node.distRatio
    const ny = cy + Math.sin(node.angle) * maxR * node.distRatio
    wavesRef.current.push({
      x: nx,
      y: ny,
      radius: 6,
      maxRadius: Math.hypot(width, height) * 0.7,
      alpha: 0.95,
    })
    nodeFlashRef.current = 1
  }, [pulseTrigger])

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let rafId = 0
    let isVisible = true
    let pointerX = -9999
    let pointerY = -9999
    let coordLat = 17.724
    let coordLng = 83.314
    let isTouch = false

    let particles: AmbientParticle[] = []
    const trajectories: ClusterTrajectory[] = []
    let frameCount = 0
    let sweepAngle = 0

    const initParticles = (w: number, h: number) => {
      particles = Array.from({ length: PARTICLE_COUNT }, () => {
        const vx = (Math.random() - 0.5) * 0.28
        const vy = (Math.random() - 0.5) * 0.28
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx,
          vy,
          baseVx: vx,
          baseVy: vy,
          alpha: 0.22 + Math.random() * 0.33,
          size: 1.2 + Math.random() * 1.1,
        }
      })
    }

    const resize = () => {
      const rect = container.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.floor(rect.width))
      const h = Math.max(1, Math.floor(rect.height))
      sizeRef.current = { width: w, height: h }

      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      initParticles(w, h)
    }

    const onMouseMove = (e: MouseEvent) => {
      if (isTouch) return
      const rect = canvas.getBoundingClientRect()
      pointerX = e.clientX - rect.left
      pointerY = e.clientY - rect.top
    }

    const onMouseLeave = () => {
      pointerX = -9999
      pointerY = -9999
    }

    const onTouchStart = () => {
      isTouch = true
      pointerX = -9999
      pointerY = -9999
    }

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0.05 },
    )
    observer.observe(container)

    const spawnTrajectory = (w: number, h: number, cx: number, cy: number, maxR: number) => {
      const targetIdx = Math.floor(Math.random() * RADAR_NODES.length)
      const edgeAngle = Math.random() * Math.PI * 2
      const startR = maxR * (1.28 + Math.random() * 0.35)
      const startX = Math.max(20, Math.min(w - 20, cx + Math.cos(edgeAngle) * startR))
      const startY = Math.max(20, Math.min(h - 20, cy + Math.sin(edgeAngle) * startR))
      const ctrlAngle = edgeAngle + (Math.random() > 0.5 ? 0.55 : -0.55)
      const ctrlX = cx + Math.cos(ctrlAngle) * maxR * 0.75
      const ctrlY = cy + Math.sin(ctrlAngle) * maxR * 0.75
      trajectories.push({
        startX,
        startY,
        ctrlX,
        ctrlY,
        targetIdx,
        progress: 0,
        speed: 0.011 + Math.random() * 0.006,
        quarantined: Math.random() < 0.25,
      })
    }

    const drawRadar = (w: number, h: number, animated: boolean) => {
      const cx = w >= 900 ? w * 0.68 : w * 0.5
      const cy = w >= 900 ? h * 0.41 : h * 0.32
      const maxR = Math.min(w * 0.23, h * 0.33)

      const isLight =
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('light-mode')
      const inkRgb = isLight ? '10, 10, 11' : '244, 244, 245'
      const lineRgb = isLight ? '10, 10, 11' : '255, 255, 255'

      // Concentric range rings: 1km, 2.5km, 5km
      const rings = [
        { r: maxR * 0.36, label: '1KM' },
        { r: maxR * 0.68, label: '2.5KM' },
        { r: maxR, label: '5KM' },
      ]

      ctx.save()
      for (const ring of rings) {
        ctx.beginPath()
        ctx.arc(cx, cy, ring.r, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(${lineRgb}, 0.09)`
        ctx.lineWidth = 1
        ctx.stroke()

        ctx.fillStyle = 'rgba(113, 113, 122, 0.75)'
        ctx.font = '9px "JetBrains Mono", monospace'
        ctx.fillText(ring.label, cx + 4, cy - ring.r + 10)
      }

      // Crosshair axes + degree ticks
      ctx.strokeStyle = `rgba(${lineRgb}, 0.06)`
      ctx.beginPath()
      ctx.moveTo(cx - maxR - 14, cy)
      ctx.lineTo(cx + maxR + 14, cy)
      ctx.moveTo(cx, cy - maxR - 14)
      ctx.lineTo(cx, cy + maxR + 14)
      ctx.stroke()

      for (let deg = 0; deg < 360; deg += 15) {
        const rad = (deg * Math.PI) / 180
        const inner = deg % 45 === 0 ? maxR - 6 : maxR - 3
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner)
        ctx.lineTo(cx + Math.cos(rad) * maxR, cy + Math.sin(rad) * maxR)
        ctx.strokeStyle = deg % 45 === 0 ? `rgba(${inkRgb}, 0.24)` : `rgba(${lineRgb}, 0.1)`
        ctx.stroke()
      }

      // Rotating sweep wedge
      if (animated) {
        sweepAngle = (sweepAngle + 0.012) % (Math.PI * 2)
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR)
        grad.addColorStop(0, 'rgba(244, 244, 245, 0.14)')
        grad.addColorStop(1, 'rgba(244, 244, 245, 0.02)')
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.arc(cx, cy, maxR, sweepAngle - 0.36, sweepAngle)
        ctx.closePath()
        ctx.fillStyle = grad
        ctx.fill()

        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + Math.cos(sweepAngle) * maxR, cy + Math.sin(sweepAngle) * maxR)
        ctx.strokeStyle = 'rgba(244, 244, 245, 0.28)'
        ctx.lineWidth = 1
        ctx.stroke()
      }

      // 5 Vizag micro-zone nodes
      const nodeCoords = RADAR_NODES.map((node) => {
        const nx = cx + Math.cos(node.angle) * maxR * node.distRatio
        const ny = cy + Math.sin(node.angle) * maxR * node.distRatio
        return { ...node, nx, ny }
      })

      for (const node of nodeCoords) {
        if (node.critical) {
          const pulse = animated ? (Math.sin(frameCount * 0.06) + 1) * 0.5 : 0.5
          const flash = nodeFlashRef.current
          ctx.beginPath()
          ctx.arc(node.nx, node.ny, 8 + pulse * 6 + flash * 10, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(255, 69, 0, ${(0.25 + pulse * 0.28 + flash * 0.45).toFixed(2)})`
          ctx.lineWidth = 1.25
          ctx.stroke()

          ctx.beginPath()
          ctx.arc(node.nx, node.ny, 3.2, 0, Math.PI * 2)
          ctx.fillStyle = '#FF4500'
          ctx.fill()
        } else {
          ctx.beginPath()
          ctx.arc(node.nx, node.ny, 6, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(${inkRgb}, 0.25)`
          ctx.lineWidth = 1
          ctx.stroke()

          ctx.beginPath()
          ctx.arc(node.nx, node.ny, 2.2, 0, Math.PI * 2)
          ctx.fillStyle = isLight ? '#0A0A0B' : '#F4F4F5'
          ctx.fill()
        }

        ctx.font = '9.5px "JetBrains Mono", monospace'
        ctx.fillStyle = node.critical ? '#FF4500' : `rgba(${inkRgb}, 0.72)`
        ctx.fillText(node.label, node.nx + 10, node.ny + 3)
      }

      // Ambient Signal-to-Cluster Trajectories
      if (animated) {
        if (frameCount % 108 === 20) {
          spawnTrajectory(w, h, cx, cy, maxR)
        }
        for (let i = trajectories.length - 1; i >= 0; i -= 1) {
          const tr = trajectories[i]
          tr.progress += tr.speed
          if (tr.progress >= 1) {
            trajectories.splice(i, 1)
            continue
          }
          const target = nodeCoords[tr.targetIdx]
          let t = tr.progress
          let endX = target.nx
          let endY = target.ny
          if (tr.quarantined && t > 0.65) {
            const bounce = (t - 0.65) / 0.35
            endX = target.nx + (tr.startX - target.nx) * 0.45 * bounce
            endY = target.ny + (tr.startY - target.ny) * 0.45 * bounce - 26 * bounce
            t = 0.65 + bounce * 0.35
          }
          const inv = 1 - t
          const px = inv * inv * tr.startX + 2 * inv * t * tr.ctrlX + t * t * endX
          const py = inv * inv * tr.startY + 2 * inv * t * tr.ctrlY + t * t * endY

          ctx.beginPath()
          ctx.arc(px, py, tr.quarantined ? 2.1 : 2.2, 0, Math.PI * 2)
          ctx.fillStyle = tr.quarantined
            ? `rgba(245, 158, 11, ${(1 - tr.progress * 0.5).toFixed(2)})`
            : `rgba(244, 244, 245, ${(0.85 * (1 - tr.progress * 0.35)).toFixed(2)})`
          ctx.fill()
        }
      }

      ctx.restore()
    }

    const renderFrame = (animated: boolean) => {
      const { width, height } = sizeRef.current
      const isLight =
        typeof document !== 'undefined' &&
        document.documentElement.classList.contains('light-mode')
      const inkRgb = isLight ? '10, 10, 11' : '244, 244, 245'
      const lineRgb = isLight ? '10, 10, 11' : '255, 255, 255'
      ctx.clearRect(0, 0, width, height)

      // Update & draw ambient constellation particles
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        if (animated) {
          if (pointerX > -1000) {
            const dx = p.x - pointerX
            const dy = p.y - pointerY
            const dist = Math.hypot(dx, dy)
            if (dist < CURSOR_RADIUS && dist > 0.01) {
              const force = (1 - dist / CURSOR_RADIUS) * 0.42
              p.vx += (dx / dist) * force
              p.vy += (dy / dist) * force
            }
          }
          p.vx += (p.baseVx - p.vx) * 0.04
          p.vy += (p.baseVy - p.vy) * 0.04
          p.x += p.vx
          p.y += p.vy
          if (p.x < 0) p.x = width
          if (p.x > width) p.x = 0
          if (p.y < 0) p.y = height
          if (p.y > height) p.y = 0
        }

        ctx.fillStyle = `rgba(${inkRgb}, ${p.alpha.toFixed(2)})`
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size)
      }

      // Subtle constellation proximity lines
      ctx.lineWidth = 0.75
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i]
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j]
          const dx = a.x - b.x
          const dy = a.y - b.y
          if (dx * dx + dy * dy < 8800) {
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.strokeStyle = `rgba(${lineRgb}, 0.06)`
            ctx.stroke()
          }
        }
      }

      drawRadar(width, height, animated)

      // Shockwaves
      const waves = wavesRef.current
      for (let i = waves.length - 1; i >= 0; i -= 1) {
        const wave = waves[i]
        wave.radius += 8.5
        wave.alpha *= 0.968
        if (wave.radius > wave.maxRadius || wave.alpha < 0.03) {
          waves.splice(i, 1)
          continue
        }
        ctx.beginPath()
        ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255, 69, 0, ${wave.alpha.toFixed(2)})`
        ctx.lineWidth = 1.5
        ctx.stroke()
      }

      if (nodeFlashRef.current > 0.01) {
        nodeFlashRef.current *= 0.93
      } else {
        nodeFlashRef.current = 0
      }

      // Live pointer crosshair reticle + interpolated Vizag coordinates
      if (animated && pointerX > 0 && pointerY > 0) {
        const targetLat = 17.724 + (0.5 - pointerY / height) * 0.045
        const targetLng = 83.314 + (pointerX / width - 0.5) * 0.055
        coordLat += (targetLat - coordLat) * 0.14
        coordLng += (targetLng - coordLng) * 0.14

        ctx.save()
        ctx.strokeStyle = 'rgba(244, 244, 245, 0.35)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(pointerX, pointerY, 12, 0, Math.PI * 2)
        ctx.moveTo(pointerX - 18, pointerY)
        ctx.lineTo(pointerX - 6, pointerY)
        ctx.moveTo(pointerX + 6, pointerY)
        ctx.lineTo(pointerX + 18, pointerY)
        ctx.moveTo(pointerX, pointerY - 18)
        ctx.lineTo(pointerX, pointerY - 6)
        ctx.moveTo(pointerX, pointerY + 6)
        ctx.lineTo(pointerX, pointerY + 18)
        ctx.stroke()

        ctx.font = '9.5px "JetBrains Mono", monospace'
        ctx.fillStyle = 'rgba(244, 244, 245, 0.65)'
        ctx.fillText(
          `${coordLat.toFixed(4)}°N · ${coordLng.toFixed(4)}°E`,
          pointerX + 16,
          pointerY - 10,
        )
        ctx.restore()
      }
    }

    const loop = () => {
      if (isVisible) {
        frameCount += 1
        renderFrame(true)
      }
      rafId = window.requestAnimationFrame(loop)
    }

    resize()
    if (reducedMotion) {
      renderFrame(false)
    } else {
      window.addEventListener('mousemove', onMouseMove, { passive: true })
      window.addEventListener('mouseleave', onMouseLeave)
      window.addEventListener('touchstart', onTouchStart, { passive: true })
      rafId = window.requestAnimationFrame(loop)
    }
    window.addEventListener('resize', resize)

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      observer.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseleave', onMouseLeave)
      window.removeEventListener('touchstart', onTouchStart)
    }
  }, [])

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0 overflow-hidden">
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_34%,rgba(9,9,11,0.82)_0%,rgba(9,9,11,0.35)_48%,rgba(9,9,11,0.08)_100%)] [.light-mode_&]:hidden"
      />
    </div>
  )
}
