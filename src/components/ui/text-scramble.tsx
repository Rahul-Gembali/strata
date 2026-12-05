import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface TextScrambleProps {
  children: string
  className?: string
  duration?: number
  characterSet?: string
  trigger?: boolean
}

const DEFAULT_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789//·'

export function TextScramble({
  children,
  className,
  duration = 0.75,
  characterSet = DEFAULT_CHARS,
  trigger = true,
}: TextScrambleProps) {
  const reducedMotion = useReducedMotion()
  const [displayText, setDisplayText] = useState(children)

  useEffect(() => {
    if (reducedMotion || !trigger) {
      setDisplayText(children)
      return
    }

    let rafId = 0
    const start = performance.now()
    const totalMs = Math.max(200, duration * 1000)

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / totalMs)
      const revealedCount = Math.floor(progress * children.length)

      let next = ''
      for (let i = 0; i < children.length; i += 1) {
        const ch = children[i]
        if (ch === ' ' || ch === '/' || ch === '·') {
          next += ch
        } else if (i < revealedCount) {
          next += ch
        } else {
          next += characterSet[Math.floor(Math.random() * characterSet.length)]
        }
      }
      setDisplayText(next)

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        setDisplayText(children)
      }
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [children, duration, characterSet, trigger, reducedMotion])

  return <span className={cn('font-mono-kpi', className)}>{displayText}</span>
}
