import { Toaster as Sonner, type ToasterProps } from 'sonner'
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from 'lucide-react'

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-[#10B981]" />,
        info: <InfoIcon className="size-4 text-[#38BDF8]" />,
        warning: <TriangleAlertIcon className="size-4 text-[#F59E0B]" />,
        error: <OctagonXIcon className="size-4 text-[#EF4444]" />,
        loading: <Loader2Icon className="size-4 animate-spin text-[#38BDF8]" />,
      }}
      style={
        {
          '--normal-bg': '#111622',
          '--normal-text': '#F1F5F9',
          '--normal-border': 'rgba(255, 255, 255, 0.08)',
          '--border-radius': 'var(--radius)',
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: 'cn-toast',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
