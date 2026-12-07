import { useEffect, useRef, type ChangeEvent, type DragEvent } from 'react'
import { foley } from '@/lib/foley'

interface TrampolineDropzoneProps {
  onFileSelected: (file: File) => Promise<void> | void
  label?: string
  hasMedia?: boolean
  capture?: 'environment' | 'user'
  className?: string
}

export function TrampolineDropzone({
  onFileSelected,
  label = 'DROP FILE OR TAP TO ATTACH',
  hasMedia = false,
  capture = 'environment',
  className = '',
}: TrampolineDropzoneProps) {
  const stageRef = useRef<HTMLLabelElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const simRef = useRef({
    hasFile: hasMedia,
    dragOver: false,
    chipY: -24,
    chipVy: 0,
    chipRot: 0,
    netY: 0,
    netVy: 0,
    bounces: 0,
    fileName: '',
  })

  useEffect(() => {
    const s = simRef.current
    if (hasMedia && !s.hasFile) {
      s.hasFile = true
      s.chipY = -20
      s.chipVy = 120
      s.bounces = 0
      s.fileName = s.fileName || 'attached_proof.jpg'
    } else if (!hasMedia) {
      s.hasFile = false
    }
  }, [hasMedia])

  useEffect(() => {
    let rafId = 0
    let last = performance.now()

    const tick = (now: number) => {
      const frameDt = Math.min(0.033, Math.max(0.001, (now - last) / 1000))
      last = now
      const s = simRef.current
      const dt = frameDt / 4

      const h = stageRef.current?.clientHeight || 68
      const netBase = Math.max(36, h - 18)

      for (let stepIdx = 0; stepIdx < 4; stepIdx += 1) {
        if (s.hasFile) {
          s.chipVy += 1280 * dt
          s.chipY += s.chipVy * dt
          s.chipRot *= Math.exp(-8 * dt)
          const restY = netBase - 12
          if (s.chipY > restY) {
            const pen = s.chipY - restY
            s.chipY = restY
            if (s.chipVy > 55) {
              s.netVy += s.chipVy * 0.55
              s.chipVy = -s.chipVy * (s.bounces === 0 ? 0.42 : 0.22)
              s.bounces += 1
              foley.boing(0.85 + s.bounces * 0.12)
            } else {
              s.chipVy = 0
              s.netVy += pen * 20 * dt
            }
          }
        }
        s.netVy += (-240 * s.netY - 9.5 * s.netVy) * dt
        s.netY += s.netVy * dt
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
          const chPx = rect.height
          const nb = chPx - 18
          const padX = 16
          ctx.save()
          ctx.scale(dpr, dpr)
          ctx.clearRect(0, 0, w, chPx)

          ctx.beginPath()
          ctx.moveTo(padX, nb)
          ctx.quadraticCurveTo(w * 0.5, nb + s.netY * 1.9, w - padX, nb)
          ctx.strokeStyle = Math.abs(s.netY) > 1.2 || s.dragOver ? '#FF4D00' : 'rgba(138,138,145,0.45)'
          ctx.lineWidth = 2
          ctx.lineCap = 'round'
          ctx.stroke()

          ;[padX, w - padX].forEach((ax) => {
            ctx.beginPath()
            ctx.arc(ax, nb, 2.5, 0, Math.PI * 2)
            ctx.fillStyle = '#71717A'
            ctx.fill()
          })

          if (!s.hasFile) {
            ctx.font = '500 10px "JetBrains Mono", monospace'
            ctx.textAlign = 'center'
            ctx.fillStyle = '#71717A'
            ctx.fillText(label, w * 0.5, nb - 16)
          } else {
            const cy = Math.min(nb - 12 + s.netY * 0.9, s.chipY)
            ctx.save()
            ctx.translate(w * 0.5, cy)
            ctx.rotate(s.chipRot)
            ctx.fillStyle = '#18181B'
            ctx.strokeStyle = 'rgba(255,255,255,0.18)'
            ctx.beginPath()
            ctx.roundRect(-84, -12, 168, 24, 5)
            ctx.fill()
            ctx.stroke()
            ctx.fillStyle = '#FF4D00'
            ctx.beginPath()
            ctx.arc(-72, 0, 3, 0, Math.PI * 2)
            ctx.fill()
            ctx.font = '500 10px "JetBrains Mono", monospace'
            ctx.textAlign = 'left'
            ctx.textBaseline = 'middle'
            ctx.fillStyle = '#F4F4F5'
            ctx.fillText(s.fileName.slice(0, 20), -62, 0)
            ctx.restore()
          }
          ctx.restore()
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [label])

  async function triggerFile(file: File) {
    foley.unlock()
    foley.whoosh()
    const s = simRef.current
    s.hasFile = true
    s.fileName = file.name
    s.chipY = -20
    s.chipVy = 120
    s.chipRot = (Math.random() - 0.5) * 0.25
    s.bounces = 0
    await onFileSelected(file)
  }

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) void triggerFile(file)
    e.target.value = ''
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    simRef.current.dragOver = false
    const file = e.dataTransfer?.files?.[0]
    if (file) void triggerFile(file)
  }

  return (
    <label
      ref={stageRef}
      onDragOver={(e) => {
        e.preventDefault()
        simRef.current.dragOver = true
      }}
      onDragLeave={() => {
        simRef.current.dragOver = false
      }}
      onDrop={handleDrop}
      className={[
        'relative block h-[68px] w-full cursor-pointer overflow-hidden rounded-[2px] border border-dashed border-white/[0.18] bg-[#09090B]',
        className,
      ].join(' ')}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
      <input
        type="file"
        accept="image/*"
        capture={capture}
        onChange={handleChange}
        className="hidden"
      />
    </label>
  )
}
