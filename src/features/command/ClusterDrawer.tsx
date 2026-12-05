import { CheckCircle, MapPin, Truck, Warning, WarningOctagon } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { SafeEvidenceImage } from '@/components/SafeEvidenceImage'
import { Separator } from '@/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TacticalFrame } from '@/components/ui/tactical-frame'
import { AuditTabContent, SignalsTabContent } from '@/features/command/ClusterDrawerSignals'
import { rankUnitsForIncident } from '@/lib/triageMath'
import type {
  ActivityLog,
  Dispatch,
  Incident,
  RawReport,
  ResponseUnit,
  RiskZone,
} from '@/lib/supabase'

interface ClusterDrawerProps {
  incident: Incident | null
  allIncidents: Incident[]
  reports: RawReport[]
  dispatch: Dispatch | null
  logs: ActivityLog[]
  units: ResponseUnit[]
  riskZones: RiskZone[]
  dispatchingUnitId: string | null
  overridingReportId: string | null
  onClose: () => void
  onDispatchUnit: (incidentId: string, unitId: string, routeWarning: string | null) => void
  onOverrideTrust: (reportId: string, incidentId: string, nextStatus: 'verified' | 'flagged_stale') => void
}

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function ClusterDrawer({
  incident,
  allIncidents,
  reports,
  dispatch,
  logs,
  units,
  riskZones,
  dispatchingUnitId,
  overridingReportId,
  onClose,
  onDispatchUnit,
  onOverrideTrust,
}: ClusterDrawerProps) {
  const rankedUnits = incident ? rankUnitsForIncident(incident, units, riskZones) : []
  const recommendedUnitId =
    rankedUnits.find((r) => r.unit.status === 'available' && r.skillMatch)?.unit.id ??
    rankedUnits.find((r) => r.unit.status === 'available')?.unit.id ??
    null
  const linkedHazards = incident
    ? allIncidents.filter((i) => incident.linked_incident_ids?.includes(i.id))
    : []
  const dispatchLocked = incident ? incident.status !== 'open' : true
  const maxBreakdownPts = Math.max(
    25,
    ...(incident?.score_breakdown ?? []).map((b) => Math.abs(b.points)),
  )

  return (
    <Sheet open={Boolean(incident)} onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto border-white/[0.08] bg-[#09090B] p-0 text-[#F4F4F5] sm:max-w-xl"
      >
        {incident && (
          <>
            <SheetHeader className="border-b border-white/[0.08] bg-[#111113] p-4 pr-10">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={[
                    'rounded-[2px] border px-2 py-0.5 font-mono-kpi text-[11px] font-semibold',
                    incident.is_compounded
                      ? 'border-[#FF4500]/60 bg-[#FF4500]/15 text-[#FF4500]'
                      : 'border-white/[0.16] bg-[#18181B] text-[#F4F4F5]',
                  ].join(' ')}
                >
                  P{incident.priority_score} · {incident.confidence_score}% CONF
                </span>
                <span className="font-mono-kpi text-[11px] text-[#71717A]">
                  <MapPin className="mr-1 inline size-3 text-[#A1A1AA]" />
                  {incident.ward_name} ({incident.lat.toFixed(4)}, {incident.lng.toFixed(4)})
                </span>
              </div>
              <SheetTitle className="font-heading mt-1 text-base font-semibold text-[#F4F4F5]">
                {incident.title}
              </SheetTitle>
              <SheetDescription className="text-xs text-[#A1A1AA]">
                {incident.ai_summary ?? 'Grounded spatial assessment queued.'}
              </SheetDescription>
            </SheetHeader>

            <Tabs defaultValue="triage" className="p-4">
              <TabsList className="w-full rounded-[2px] border border-white/[0.08] bg-[#111113]">
                <TabsTrigger value="triage" className="flex-1 rounded-[2px] text-xs">
                  Triage &amp; Dispatch
                </TabsTrigger>
                <TabsTrigger value="signals" className="flex-1 rounded-[2px] text-xs">
                  Raw Signals ({reports.length})
                </TabsTrigger>
                <TabsTrigger value="audit" className="flex-1 rounded-[2px] text-xs">
                  Audit Trail ({logs.length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="triage" className="mt-4 space-y-4">
                {incident.status === 'resolved' &&
                  dispatch &&
                  (dispatch.before_proof_url || dispatch.after_proof_url) && (
                    <TacticalFrame className="rounded-[2px] border-t-2 border-t-[#10B981] bg-[#111113] p-3.5">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 font-mono-kpi text-[11px] font-semibold tracking-wider text-[#10B981]">
                          <CheckCircle weight="duotone" className="size-4" />
                          VERIFIED GROUND CLOSURE // GEO-LOCKED
                        </span>
                        <span className="rounded-[2px] border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 font-mono-kpi text-[9px] text-[#10B981]">
                          &lt;= 150M LOCK
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                        {[
                          { label: 'BEFORE', url: dispatch.before_proof_url, meta: dispatch.before_proof_meta },
                          { label: 'AFTER', url: dispatch.after_proof_url, meta: dispatch.after_proof_meta },
                        ].map((proof) => (
                          <div key={proof.label} className="relative rounded-[2px] border border-white/[0.08] bg-[#09090B] p-2">
                            <span className="pointer-events-none absolute top-0 left-0 size-2 border-t border-l border-white/40" />
                            <span className="pointer-events-none absolute right-0 bottom-0 size-2 border-r border-b border-white/40" />
                            <span className="font-mono-kpi text-[10px] tracking-wider text-[#A1A1AA]">
                              {proof.label}
                            </span>
                            <SafeEvidenceImage
                              src={proof.url}
                              alt={proof.label}
                              className="mt-1.5 h-24 w-full"
                              emptyLabel="Proof missing"
                            />
                            {proof.meta && (
                              <div className="mt-1.5 space-y-0.5 font-mono-kpi text-[10px] text-[#71717A]">
                                <p>
                                  {proof.meta.lat.toFixed(4)}, {proof.meta.lng.toFixed(4)}
                                </p>
                                {proof.meta.captured_at && (
                                  <p>{new Date(proof.meta.captured_at).toLocaleTimeString()}</p>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </TacticalFrame>
                  )}

                {incident.is_compounded && (
                  <div className="rounded-[2px] border border-[#FF4500]/45 bg-[#FF4500]/10 p-3">
                    <div className="flex items-center gap-1.5 font-mono-kpi text-xs font-semibold text-[#FF4500]">
                      <WarningOctagon weight="bold" className="size-4" />
                      COMPOUNDED COLLISION DETECTED
                    </div>
                    <p className="mt-1 text-[11px] text-[#F4F4F5]/90">
                      Intersecting hazards:{' '}
                      {linkedHazards.length > 0
                        ? linkedHazards.map((h) => `${h.title} (${h.hazard_type})`).join(' + ')
                        : incident.linked_incident_ids.join(', ')}
                    </p>
                  </div>
                )}

                <div className="rounded-[2px] border border-white/[0.08] bg-[#111113] p-3.5">
                  <div className="mb-3 flex items-center justify-between text-xs font-semibold">
                    <span className="font-mono-kpi text-[11px] tracking-wider text-[#A1A1AA] uppercase">
                      Explainable Score Breakdown
                    </span>
                    <span className="font-mono-kpi text-xs text-[#F4F4F5]">
                      TOTAL P{incident.priority_score}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {(incident.score_breakdown ?? []).map((item, idx) => {
                      const pct = Math.min(100, Math.round((Math.abs(item.points) / maxBreakdownPts) * 100))
                      return (
                        <div key={idx} className="space-y-1">
                          <div className="flex items-center justify-between text-xs text-[#F4F4F5]">
                            <span>{item.label}</span>
                            <span
                              className={`font-mono-kpi font-semibold ${
                                item.points >= 0 ? 'text-[#F4F4F5]' : 'text-[#F59E0B]'
                              }`}
                            >
                              {item.points >= 0 ? `+${item.points}` : item.points}
                            </span>
                          </div>
                          <div className="h-[2px] w-full bg-white/[0.08]">
                            <div
                              className={`h-full ${
                                item.points < 0
                                  ? 'bg-[#F59E0B]'
                                  : incident.is_compounded
                                    ? 'bg-[#FF4500]'
                                    : 'bg-[#F4F4F5]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <Separator className="bg-white/[0.08]" />

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 font-mono-kpi text-[11px] tracking-wider text-[#F4F4F5] uppercase">
                      <Truck weight="regular" className="size-4 text-[#10B981]" />
                      Smart Unit Matching
                    </span>
                    <span className="font-mono-kpi text-[10px] text-[#71717A]">
                      STATUS: {incident.status.toUpperCase()}
                    </span>
                  </div>

                  {rankedUnits.map(({ unit, skillMatch, distanceKm, etaMinutes, routeWarning }) => {
                    const isRecommended = unit.id === recommendedUnitId && !dispatchLocked
                    return (
                      <div
                        key={unit.id}
                        className={[
                          'rounded-[2px] border p-3 text-xs',
                          isRecommended
                            ? 'border-white/[0.22] bg-[#18181B]'
                            : 'border-white/[0.08] bg-[#111113]',
                        ].join(' ')}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono-kpi font-semibold text-[#F4F4F5]">
                              {unit.callsign}
                            </span>
                            {isRecommended && (
                              <span className="rounded-[2px] bg-[#F4F4F5] px-1.5 py-0.5 font-mono-kpi text-[9px] font-semibold text-[#09090B]">
                                RECOMMENDED UNIT
                              </span>
                            )}
                            {skillMatch && (
                              <span className="rounded-[2px] border border-[#10B981]/35 bg-[#10B981]/10 px-1.5 py-0.5 font-mono-kpi text-[9px] text-[#10B981]">
                                SKILL MATCH
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="font-mono-kpi text-[11px] text-[#71717A]">
                              {distanceKm} km · {etaMinutes}m ETA
                            </span>
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              transition={SPRING}
                              disabled={
                                dispatchLocked ||
                                unit.status !== 'available' ||
                                dispatchingUnitId === unit.id
                              }
                              onClick={() => onDispatchUnit(incident.id, unit.id, routeWarning)}
                              className="inline-flex min-h-[38px] items-center rounded-[2px] bg-[#F4F4F5] px-3 text-xs font-semibold text-[#09090B] hover:bg-[#F4F4F5]/90 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {unit.status !== 'available'
                                ? unit.status.replace('_', ' ')
                                : 'Dispatch Unit'}
                            </motion.button>
                          </div>
                        </div>

                        {routeWarning && (
                          <div className="mt-2 flex items-center gap-1.5 rounded-[2px] border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2 py-1 text-[11px] text-[#F59E0B]">
                            <Warning weight="duotone" className="size-3.5 shrink-0" />
                            {routeWarning}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </TabsContent>

              <TabsContent value="signals" className="mt-4">
                <SignalsTabContent
                  incidentId={incident.id}
                  reports={reports}
                  overridingReportId={overridingReportId}
                  onOverrideTrust={onOverrideTrust}
                />
              </TabsContent>

              <TabsContent value="audit" className="mt-4">
                <AuditTabContent logs={logs} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
