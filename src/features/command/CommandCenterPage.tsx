import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ClusterDrawer } from '@/features/command/ClusterDrawer'
import { CommandKpiBar } from '@/features/command/CommandKpiBar'
import { CommandMap } from '@/features/command/CommandMap'
import { TriageFeed } from '@/features/command/TriageFeed'
import { useCommandCenter } from '@/features/command/useCommandCenter'
import { SurgeControlBar } from '@/features/simulator/SurgeControlBar'
import { useSurgeSimulator } from '@/features/simulator/useSurgeSimulator'

export function CommandCenterPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const autoStartedRef = useRef(false)
  const [pendingAutostart, setPendingAutostart] = useState(false)

  const {
    loading,
    incidents,
    filteredIncidents,
    units,
    riskZones,
    filter,
    setFilter,
    selectedIncident,
    selectedReports,
    selectedDispatch,
    selectedLogs,
    selectIncident,
    kpis,
    layerToggles,
    toggleLayer,
    dispatchUnit,
    dispatchingUnitId,
    overrideReportTrust,
    overridingReportId,
    refreshData,
  } = useCommandCenter()

  const simulator = useSurgeSimulator({ onAfterReset: refreshData })

  useEffect(() => {
    if (autoStartedRef.current) return
    if (searchParams.get('autostart') === 'surge') {
      autoStartedRef.current = true
      const next = new URLSearchParams(searchParams)
      next.delete('autostart')
      setSearchParams(next, { replace: true })
      setPendingAutostart(true)
    }
  }, [searchParams, setSearchParams])

  return (
    <main className="flex h-[calc(100vh-3.5rem)] w-full flex-col overflow-hidden bg-[#0B0E14]">
      <CommandKpiBar
        loading={loading}
        activeCount={kpis.activeCount}
        compoundedCount={kpis.compoundedCount}
        totalSignalsMerged={kpis.totalSignalsMerged}
        availableUnits={kpis.availableUnits}
        realtimeStatus={kpis.realtimeStatus}
      />

      {pendingAutostart && (
        <div className="flex items-center justify-between border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-200">
          <span>Start 15-Min Vizag Storm Surge (12 live AI signals)?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingAutostart(false)
                simulator.startSurge()
              }}
              className="rounded border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 font-semibold text-amber-100 hover:bg-amber-500/30"
            >
              Confirm & Launch
            </button>
            <button
              type="button"
              onClick={() => setPendingAutostart(false)}
              className="rounded border border-white/10 px-2 py-0.5 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <SurgeControlBar
        status={simulator.status}
        currentIndex={simulator.currentIndex}
        totalEvents={simulator.totalEvents}
        simClock={simulator.simClock}
        inFlight={simulator.inFlight}
        isResetting={simulator.isResetting}
        lastOutcome={simulator.lastOutcome}
        onStart={simulator.startSurge}
        onPause={simulator.pauseSurge}
        onResume={simulator.resumeSurge}
        onStep={() => void simulator.stepNext()}
        onReset={() => void simulator.resetDemo()}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <TriageFeed
          loading={loading}
          incidents={filteredIncidents}
          selectedIncidentId={selectedIncident?.id ?? null}
          filter={filter}
          onFilterChange={setFilter}
          onSelectIncident={(id) => selectIncident(id)}
        />

        <CommandMap
          incidents={incidents}
          units={units}
          riskZones={riskZones}
          selectedIncident={selectedIncident}
          layerToggles={layerToggles}
          onToggleLayer={toggleLayer}
          onSelectIncident={(id) => selectIncident(id)}
        />
      </div>

      <ClusterDrawer
        incident={selectedIncident}
        allIncidents={incidents}
        reports={selectedReports}
        dispatch={selectedDispatch}
        logs={selectedLogs}
        units={units}
        riskZones={riskZones}
        dispatchingUnitId={dispatchingUnitId}
        overridingReportId={overridingReportId}
        onClose={() => selectIncident(null)}
        onDispatchUnit={dispatchUnit}
        onOverrideTrust={overrideReportTrust}
      />
    </main>
  )
}
