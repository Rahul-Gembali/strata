import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface TacticalFrameProps {
  children: ReactNode
  className?: string
  active?: boolean
  showCrosshairs?: boolean
}

export function TacticalFrame({
  children,
  className,
  active = false,
  showCrosshairs = true,
}: TacticalFrameProps) {
  const tickColor = active ? 'text-[#FF4500]/75' : 'text-white/25'

  return (
    <div
      className={cn(
        'relative rounded-md border bg-[#111113]',
        active ? 'border-[#FF4500]/35' : 'border-white/[0.08]',
        className,
      )}
    >
      {showCrosshairs && (
        <>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -top-[5px] -left-[4px] select-none font-mono text-[10px] leading-none',
              tickColor,
            )}
          >
            +
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -top-[5px] -right-[4px] select-none font-mono text-[10px] leading-none',
              tickColor,
            )}
          >
            +
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -bottom-[5px] -left-[4px] select-none font-mono text-[10px] leading-none',
              tickColor,
            )}
          >
            +
          </span>
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute -bottom-[5px] -right-[4px] select-none font-mono text-[10px] leading-none',
              tickColor,
            )}
          >
            +
          </span>
        </>
      )}
      {children}
    </div>
  )
}
