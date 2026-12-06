import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Command, Compass, QrCode, ShieldCheck } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { QrJudgeModal } from '@/components/QrJudgeModal'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: Compass },
  { to: '/command', label: 'Command Center', icon: Command },
  { to: '/field', label: 'Field / Citizen', icon: ShieldCheck },
] as const

const SPRING_TRANSITION = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
}

export function AppHeader() {
  const [qrOpen, setQrOpen] = useState(false)
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const baseUrl = `${origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}`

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
          aria-label="Demo Role Switcher"
          className="flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#111113] p-1"
        >
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                [
                  'relative flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors',
                  isActive ? 'text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="strata-nav-pill"
                      transition={SPRING_TRANSITION}
                      className="absolute inset-0 rounded border border-white/[0.16] bg-[#18181B]"
                    >
                      <span className="absolute bottom-0 left-1/2 h-[2px] w-4 -translate-x-1/2 rounded-full bg-[#FF4500]" />
                    </motion.span>
                  )}
                  <Icon
                    weight={isActive ? 'duotone' : 'regular'}
                    className={
                      isActive ? 'relative z-10 size-3.5 text-[#F4F4F5]' : 'relative z-10 size-3.5'
                    }
                  />
                  <span className="relative z-10 hidden sm:inline">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center justify-end">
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
