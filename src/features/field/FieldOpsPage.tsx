import { useSearchParams } from 'react-router-dom'
import { ShieldCheck, UserCircle } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { CitizenReportView } from '@/features/field/CitizenReportView'
import { OfflineStatusBanner } from '@/features/field/OfflineStatusBanner'
import { ResponderTaskView } from '@/features/field/ResponderTaskView'
import { useFieldOps } from '@/features/field/useFieldOps'
import { foley } from '@/lib/foley'

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function FieldOpsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') === 'responder' ? 'responder' : 'citizen'

  const {
    loading,
    isOffline,
    isDeadZoneSimulated,
    setIsDeadZoneSimulated,
    queuedItems,
    isSyncing,
    activeTasks,
    submittingCitizen,
    updatingTaskId,
    submitCitizenReport,
    markResponderArrived,
    submitVerifiedClosure,
    syncOfflineQueue,
    compressFile,
    captureDemoPhoto,
  } = useFieldOps()

  function handleTabChange(next: 'citizen' | 'responder') {
    if (next !== activeTab) {
      foley.unlock()
      foley.click(next === 'responder' ? 1020 : 880, 0.05)
    }
    setSearchParams({ tab: next }, { replace: true })
  }

  return (
    <main className="min-h-[calc(100vh-3.5rem)] w-full bg-[#09090B]">
      <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-4 sm:px-4">
        <OfflineStatusBanner
          isOffline={isOffline}
          isDeadZoneSimulated={isDeadZoneSimulated}
          queuedCount={queuedItems.length}
          isSyncing={isSyncing}
          onToggleDeadZone={setIsDeadZoneSimulated}
          onSyncNow={() => void syncOfflineQueue()}
        />

        {/* Jelly-Inertia Segmented Mode Switcher */}
        <div
          role="tablist"
          aria-label="Field Operations Mode"
          className="grid grid-cols-2 gap-1 rounded-[2px] border border-white/[0.08] bg-[#111113] p-1"
        >
          {[
            { id: 'citizen' as const, label: 'Citizen Reporter', icon: UserCircle },
            {
              id: 'responder' as const,
              label: `Field Responder (${activeTasks.length})`,
              icon: ShieldCheck,
            },
          ].map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(id)}
                className={[
                  'relative flex min-h-[44px] items-center justify-center gap-2 rounded-[2px] px-3 text-xs font-medium transition-colors',
                  active ? 'text-[#F4F4F5]' : 'text-[#71717A] hover:text-[#F4F4F5]',
                ].join(' ')}
              >
                {active && (
                  <motion.span
                    layoutId="field-mode-pill"
                    transition={SPRING}
                    className="absolute inset-0 rounded-[2px] border border-white/[0.16] bg-[#18181B]"
                  >
                    <span className="absolute bottom-0 left-1/2 h-[2px] w-6 -translate-x-1/2 rounded-full bg-[#FF4500]" />
                  </motion.span>
                )}
                <Icon weight={active ? 'duotone' : 'regular'} className="relative z-10 size-4" />
                <span className="relative z-10">{label}</span>
              </button>
            )
          })}
        </div>

        {activeTab === 'citizen' ? (
          <CitizenReportView
            submitting={submittingCitizen}
            onCompressFile={compressFile}
            onCaptureDemoPhoto={captureDemoPhoto}
            onSubmitReport={submitCitizenReport}
          />
        ) : (
          <ResponderTaskView
            loading={loading}
            tasks={activeTasks}
            queuedItems={queuedItems}
            updatingTaskId={updatingTaskId}
            onMarkArrived={markResponderArrived}
            onCompressFile={compressFile}
            onCaptureDemoPhoto={captureDemoPhoto}
            onSubmitClosure={submitVerifiedClosure}
          />
        )}
      </div>
    </main>
  )
}
