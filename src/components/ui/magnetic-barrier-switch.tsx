import { useEffect, useRef, type PointerEvent } from 'react'
import { foley } from '@/lib/foley'

interface MagneticBarrierSwitchProps {
  id?: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  ariaLabel?: string
}

const TRAVEL = 34

export function MagneticBarrierSwitch({
  id,
  checked,
  onCheckedChange,
  ariaLabel = 'Magnetic Barrier Switch',
}: MagneticBarrierSwitchProps) {
  const housingRef = useRef<HTMLDivElement>(null)
  const puckRef = useRef<HTMLDivElement>(null)
  const ledRef = useRef<HTMLDivElement>(null)
  const checkedRef = useRef(checked)
  const onChangeRef = useRef(onCheckedChange)
  checkedRef.current = checked
  onChangeRef.current = onCheckedChange

  const simRef = useRef({
    isOn: checked,
    x: checked ? TRAVEL : 0,
    vx: 0,
    hx: 0,
    hvx: 0,
    squash: 0,
    squashV: 0,
    dragging: false,
    startX: 0,
    startPuckX: 0,
    lastX: 0,
    estVx: 0,
    moved: 0,
  })

  useEffect(() => {
    if (!simRef.current.dragging && simRef.current.isOn !== checked) {
      simRef.current.isOn = checked
      simRef.current.vx += (checked ? 1 : -1) * 320
    }
  }, [checked])

  useEffect(() => {
    let rafId = 0
    let last = performance.now()

    const tick = (now: number) => {
      const frameDt = Math.min(0.033, Math.max(0.001, (now - last) / 1000))
      last = now
      const s = simRef.current
      const dt = frameDt / 4

      for (let stepIdx = 0; stepIdx < 4; stepIdx += 1) {
        if (!s.dragging) {
          const target = s.isOn ? TRAVEL : 0
          const norm = (s.x - TRAVEL * 0.5) / (TRAVEL * 0.5)
          const hill = Math.abs(norm) < 0.85 ? norm * 920 : 0
          const f = -340 * (s.x - target) + hill - 17.5 * s.vx
          s.vx += f * dt
          s.x += s.vx * dt

          if (s.x > TRAVEL) {
            const ov = s.x - TRAVEL
            s.x = TRAVEL
            if (s.vx > 25) {
              s.hvx += s.vx * 0.22
              s.squashV -= Math.min(18, s.vx * 0.03)
              foley.click(1420, Math.min(0.07, s.vx * 0.00014), 0.014)
            }
            s.vx = -s.vx * 0.36 - ov * 40
          } else if (s.x < 0) {
            const ov = -s.x
            s.x = 0
            if (s.vx < -25) {
              s.hvx += s.vx * 0.22
              s.squashV -= Math.min(18, Math.abs(s.vx) * 0.03)
              foley.click(1060, Math.min(0.07, Math.abs(s.vx) * 0.00014), 0.014)
            }
            s.vx = -s.vx * 0.36 + ov * 40
          }
        }

        const hf = -280 * s.hx - 18 * s.hvx
        s.hvx += hf * dt
        s.hx += s.hvx * dt

        const targetSq = Math.min(0.24, Math.abs(s.vx) * 0.00045)
        const sf = -320 * (s.squash - targetSq) - 16 * s.squashV
        s.squashV += sf * dt
        s.squash += s.squashV * dt
      }

      if (housingRef.current && puckRef.current && ledRef.current) {
        const sx = 1 + s.squash
        const sy = 1 - s.squash * 0.65
        housingRef.current.style.transform = `translate3d(${s.hx.toFixed(2)}px,0,0)`
        puckRef.current.style.transform = `translate3d(${s.x.toFixed(2)}px,0,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`
        ledRef.current.style.backgroundColor = s.isOn ? '#FF4D00' : '#71717A'
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [])

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    foley.unlock()
    housingRef.current?.setPointerCapture(e.pointerId)
    const s = simRef.current
    s.dragging = true
    s.startX = e.clientX
    s.startPuckX = s.x
    s.lastX = e.clientX
    s.estVx = 0
    s.moved = 0
    s.squashV -= 4.2
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const s = simRef.current
    if (!s.dragging) return
    const dx = e.clientX - s.startX
    s.moved = Math.abs(dx)
    const stepDx = e.clientX - s.lastX
    s.lastX = e.clientX
    s.estVx = s.estVx * 0.65 + stepDx * 60 * 0.35

    const raw = s.startPuckX + dx
    const norm = (raw - TRAVEL * 0.5) / (TRAVEL * 0.5)
    const barrier = Math.sin(norm * Math.PI) * 3.5
    s.x = Math.max(-3, Math.min(TRAVEL + 3, raw - barrier))
    s.vx = s.estVx
    s.hx = (s.x - (s.isOn ? TRAVEL : 0)) * 0.08
  }

  function endDrag(e: PointerEvent<HTMLDivElement>) {
    const s = simRef.current
    if (!s.dragging) return
    s.dragging = false
    if (housingRef.current?.hasPointerCapture(e.pointerId)) {
      housingRef.current.releasePointerCapture(e.pointerId)
    }

    if (s.moved < 5) {
      const next = !s.isOn
      s.isOn = next
      s.vx += (next ? 1 : -1) * 420
      s.squashV += 5.2
      foley.latch(next)
      onChangeRef.current(next)
    } else {
      const proj = s.x + s.estVx * 0.065
      const next = proj > TRAVEL * 0.5
      if (next !== s.isOn) {
        foley.latch(next)
        s.isOn = next
        onChangeRef.current(next)
      } else {
        foley.click(820, 0.05)
      }
      s.vx = s.estVx * 0.88
    }
  }

  return (
    <div
      ref={housingRef}
      id={id}
      data-foley="custom"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="relative flex h-8 w-[68px] shrink-0 cursor-grab touch-none items-center rounded-full border border-white/[0.14] bg-[#18181B] px-1 select-none active:cursor-grabbing"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1.5 bottom-1.5 left-1/2 w-[1px] -translate-x-1/2 bg-white/15"
      />
      <div
        ref={puckRef}
        className="pointer-events-none flex size-6 items-center justify-center rounded-full bg-[#F4F4F5] shadow"
      >
        <div ref={ledRef} className="size-2 rounded-full bg-[#71717A]" />
      </div>
    </div>
  )
}
