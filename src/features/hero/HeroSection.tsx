import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Lightning } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { QrJudgeModal } from '@/components/QrJudgeModal'
import { Magnetic } from '@/components/ui/magnetic'
import { TextScramble } from '@/components/ui/text-scramble'
import { HeroCommandDock } from '@/features/hero/HeroCommandDock'
import { ParticleFieldBg } from '@/features/hero/ParticleFieldBg'
import { useHeroStats } from '@/features/hero/useHeroStats'

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function HeroSection() {
  const {
    stats,
    isInjecting,
    lastTestResult,
    fireQuickSignal,
    citizenUrl,
    responderUrl,
    defaultSignalText,
  } = useHeroStats()
  const [qrOpen, setQrOpen] = useState(false)
  const [pulseTrigger, setPulseTrigger] = useState(0)
  const prevMergedRef = useRef(stats.signalsMerged)

  useEffect(() => {
    if (lastTestResult) {
      setPulseTrigger((prev) => prev + 1)
    }
  }, [lastTestResult])

  useEffect(() => {
    if (stats.signalsMerged > prevMergedRef.current) {
      setPulseTrigger((prev) => prev + 1)
    }
    prevMergedRef.current = stats.signalsMerged
  }, [stats.signalsMerged])

  return (
    <section className="relative flex min-h-[calc(100vh-3.5rem)] w-full flex-col justify-between overflow-x-hidden bg-[#09090B] lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden">
      {/* Layer 1: Full-Bleed Living Geospatial Particle Radar */}
      <ParticleFieldBg pulseTrigger={pulseTrigger} />

      {/* Layer 2: Monumental Upper-Left Editorial Command Block */}
      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 pt-6 pb-4 lg:px-8 lg:pt-8 lg:pb-6">
        <div className="max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2.5 text-[11px] font-medium tracking-[0.14em] text-[#A1A1AA] uppercase">
            <span className="size-1.5 animate-pulse rounded-full bg-[#FF4500]" />
            <TextScramble duration={0.85}>
              GVMC VISAKHAPATNAM // HYPERLOCAL ANOMALY TRIAGE
            </TextScramble>
          </div>

          <h1 className="font-heading text-4xl leading-[0.98] font-bold tracking-[-0.04em] sm:text-5xl xl:text-[62px]">
            <span className="block text-[#A1A1AA]">Signal Chaos,</span>
            <span className="block text-[#F4F4F5]">
              Verified Dispatch<span className="text-[#FF4500]">.</span>
            </span>
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-[#A1A1AA] xl:text-[15px]">
            Real-time citizen clustering, Vizag flood &amp; 33kV risk correlation, cascading alert
            synthesis, and geo-locked ground closure.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Magnetic intensity={0.22}>
              <motion.div
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97, y: 1 }}
                transition={SPRING}
              >
                <Link
                  to="/command?autostart=surge"
                  className="inline-flex h-10 items-center gap-2 rounded-[4px] border-t border-white/25 bg-[#FF4500] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#FF4500]/90"
                >
                  <Lightning weight="bold" className="size-4" />
                  Launch 15-Min Storm Surge
                </Link>
              </motion.div>
            </Magnetic>

            <motion.div whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} transition={SPRING}>
              <Link
                to="/command"
                className="inline-flex h-10 items-center gap-2 rounded-[4px] border border-white/15 bg-[#111113]/80 px-5 text-sm font-medium text-[#F4F4F5] backdrop-blur transition-colors hover:border-white/35 hover:bg-white/[0.04]"
              >
                Enter Command Map
                <ArrowRight weight="bold" className="size-4 text-[#71717A]" />
              </Link>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Layer 3: Full-Width Floating Hardware Command Dock */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-4 lg:px-8 lg:pb-5">
        <HeroCommandDock
          stats={stats}
          isInjecting={isInjecting}
          lastTestResult={lastTestResult}
          defaultSignalText={defaultSignalText}
          onSendSignal={fireQuickSignal}
          onOpenQrModal={() => setQrOpen(true)}
          citizenUrl={citizenUrl}
        />
      </div>

      <QrJudgeModal
        open={qrOpen}
        onOpenChange={setQrOpen}
        citizenUrl={citizenUrl}
        responderUrl={responderUrl}
      />
    </section>
  )
}
