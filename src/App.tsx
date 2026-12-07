import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppHeader } from '@/components/AppHeader'
import { ThemeWaveOverlay } from '@/components/ui/eclipse-theme-toggle'
import { Toaster } from '@/components/ui/sonner'
import { HeroSection } from '@/features/hero/HeroSection'

const CommandCenterPage = lazy(() =>
  import('@/features/command/CommandCenterPage').then((m) => ({ default: m.CommandCenterPage })),
)
const FieldOpsPage = lazy(() =>
  import('@/features/field/FieldOpsPage').then((m) => ({ default: m.FieldOpsPage })),
)

function RouteLoadingFallback({ label }: { label: string }) {
  return (
    <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center bg-[#0B0E14] font-mono-kpi text-xs text-[#94A3B8]">
      {label}
    </div>
  )
}

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ThemeWaveOverlay />
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F5]">
        <AppHeader />
        <Routes>
          <Route path="/" element={<HeroSection />} />
          <Route
            path="/command"
            element={
              <Suspense fallback={<RouteLoadingFallback label="INITIALIZING COMMAND TELEMETRY..." />}>
                <CommandCenterPage />
              </Suspense>
            }
          />
          <Route
            path="/field"
            element={
              <Suspense fallback={<RouteLoadingFallback label="INITIALIZING FIELD OPS..." />}>
                <FieldOpsPage />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster />
      </div>
    </BrowserRouter>
  )
}

export default App
