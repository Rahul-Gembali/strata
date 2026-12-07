import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Command, Compass, QrCode, ShieldCheck } from '@phosphor-icons/react'
import { QrJudgeModal } from '@/components/QrJudgeModal'
import { EclipseThemeToggle } from '@/components/ui/eclipse-theme-toggle'
import { foley } from '@/lib/foley'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: Compass },
  { to: '/command', label: 'Command Center', icon: Command },
  { to: '/field', label: 'Field / Citizen', icon: ShieldCheck },
] as const

export function AppHeader() {
  const [qrOpen, setQrOpen] = useState(false)
  const [foleyOn, setFoleyOn] = useState(() => foley.isEnabled())
  const { pathname } = useLocation()
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const baseUrl = `${origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}`

  const railRef = useRef<HTMLElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([])

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to))),
  )

  const simRef = useRef({
    idx: activeIndex,
    x: 0,
    vx: 0,
    rx: 0,
    rvx: 0,
    w: 88,
    initialized: false,
  })

  useEffect(() => {
    const s = simRef.current
    if (activeIndex !== s.idx) {
      const dir = activeIndex > s.idx ? 1 : -1
      s.rvx -= dir * 48
      s.vx += dir * 120
      s.idx = activeIndex
      foley.unlock()
      foley.latch(dir > 0)
    }
  }, [activeIndex])

  useEffect(() => {
    const syncImmediate = () => {
      const el = linkRefs.current[simRef.current.idx]
      if (!el) return
      simRef.current.w = el.offsetWidth
      if (!simRef.current.initialized) {
        simRef.current.x = el.offsetLeft - 4
        simRef.current.initialized = true
      }
    }

    syncImmediate()
    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined' && railRef.current) {
      ro = new ResizeObserver(syncImmediate)
      ro.observe(railRef.current)
    }

    let rafId = 0
    let last = performance.now()

    const tick = (now: number) => {
      const frameDt = Math.min(0.033, Math.max(0.001, (now - last) / 1000))
      last = now
      const s = simRef.current
      const el = linkRefs.current[s.idx]

      if (el) {
        s.w = el.offsetWidth
        const tx = el.offsetLeft - 4
        if (!s.initialized) {
          s.x = tx
          s.initialized = true
        }

        const dt = frameDt / 4
        for (let i = 0; i < 4; i += 1) {
          s.vx += (-340 * (s.x - tx) - 17.5 * s.vx) * dt
          s.x += s.vx * dt
          s.rvx += (-280 * s.rx - 18 * s.rvx) * dt
          s.rx += s.rvx * dt
        }

        const sx = 1 + Math.min(0.32, Math.abs(s.vx) * 0.00034)
        const sy = 1 / sx

        if (pillRef.current) {
          pillRef.current.style.width = `${s.w}px`
          pillRef.current.style.transform = `translate3d(${s.x.toFixed(2)}px,0,0) scale(${sx.toFixed(3)},${sy.toFixed(3)})`
        }
        if (railRef.current) {
          railRef.current.style.transform = `translate3d(${s.rx.toFixed(2)}px,0,0)`
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
      ro?.disconnect()
    }
  }, [])

  return (
    <>
      <header className="sticky top-0 z-50 grid h-14 w-full grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-white/[0.08] bg-[#09090B]/90 px-4 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <NavLink to="/" className="group flex items-center gap-2.5 text-[#F4F4F5]">
            <span className="relative flex size-6 items-center justify-center rounded border border-white/[0.16] bg-[#111113]">
              <span className="size-1.5 rounded-full bg-[#FF4500]" />
              <span className="absolute size-1.5 animate-ping rounded-full bg-[#FF4500]/60" />
            </span>
            <span className="font-heading text-sm font-bold tracking-[0.22em] text-[#F4F4F5]">
              STRATA
            </span>
          </NavLink>

          <span className="hidden items-center gap-2 border-l border-white/[0.08] pl-3 font-mono-kpi text-[10px] tracking-[0.12em] text-[#71717A] lg:inline-flex">
            VIZAG · GVMC // 17.72°N 83.31°E
          </span>
        </div>

        <nav
          ref={railRef}
          aria-label="Demo Role Switcher"
          className="relative flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#111113] p-1"
        >
          <div
            ref={pillRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-1 left-1 z-0 h-[calc(100%-8px)] rounded border border-white/[0.16] bg-[#18181B]"
          >
            <span className="absolute bottom-0 left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-[#FF4500]" />
          </div>

          {NAV_ITEMS.map(({ to, label, icon: Icon }, idx) => (
            <NavLink
              key={to}
              ref={(el) => {
                linkRefs.current[idx] = el
              }}
              to={to}
              end={to === '/'}
              data-foley="custom"
              className={({ isActive }) =>
                [
                  'relative z-10 flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  isActive ? 'text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    weight={isActive ? 'duotone' : 'regular'}
                    className="size-3.5 shrink-0"
                  />
                  <span className="hidden whitespace-nowrap sm:inline">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            data-foley="custom"
            onClick={() => setFoleyOn(foley.toggle())}
            title="Toggle Web Audio Tactile Foley"
            className="tactile-press inline-flex h-8 items-center gap-1.5 rounded border border-white/[0.08] bg-[#111113] px-2 font-mono-kpi text-[10px] font-medium text-[#71717A] hover:border-white/[0.16] hover:text-[#F4F4F5]"
          >
            <span
              className={`size-1.5 rounded-full ${foleyOn ? 'bg-[#FF4500]' : 'bg-[#71717A]'}`}
            />
            <span className="hidden md:inline">{foleyOn ? 'FOLEY' : 'MUTED'}</span>
          </button>

          <EclipseThemeToggle />

          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="crosshair-corner tactile-press inline-flex h-8 items-center gap-1.5 rounded border border-white/[0.08] bg-[#111113] px-2.5 font-mono-kpi text-[11px] font-medium text-[#F4F4F5] hover:border-white/[0.16] hover:bg-[#18181B]"
          >
            <QrCode weight="regular" className="size-3.5 text-[#71717A]" />
            <span className="hidden sm:inline">Live QR</span>
          </button>
        </div>
      </header>

      <QrJudgeModal
        open={qrOpen}
        onOpenChange={setQrOpen}
        citizenUrl={`${baseUrl}/field?tab=citizen`}
        responderUrl={`${baseUrl}/field?tab=responder`}
      />
    </>
  )
}
