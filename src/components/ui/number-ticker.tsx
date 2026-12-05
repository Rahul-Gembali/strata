import { useEffect, useRef, useState } from 'react'
import { animate, useInView } from 'framer-motion'
import { cn } from '@/lib/utils'

interface NumberTickerProps {
  value: number
  direction?: 'up' | 'down'
  delay?: number
  decimalPlaces?: number
  className?: string
}

export function NumberTicker({
  value,
  direction = 'up',
  delay = 0,
  decimalPlaces = 0,
  className,
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const isInView = useInView(ref, { once: true, margin: '0px' })
  const prevValueRef = useRef<number>(direction === 'down' ? value : 0)
  const [displayValue, setDisplayValue] = useState<number>(direction === 'down' ? value : 0)

  useEffect(() => {
    if (!isInView) return

    const start = prevValueRef.current
    const target = value
    prevValueRef.current = target

    const controls = animate(start, target, {
      type: 'spring',
      stiffness: 420,
      damping: 32,
      mass: 0.8,
      delay,
      onUpdate: (latest) => setDisplayValue(latest),
    })

    return () => controls.stop()
  }, [value, delay, isInView])

  const formatted = Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(displayValue.toFixed(decimalPlaces)))

  return (
    <span ref={ref} className={cn('font-mono-kpi inline-block tabular-nums', className)}>
      {formatted}
    </span>
  )
}
