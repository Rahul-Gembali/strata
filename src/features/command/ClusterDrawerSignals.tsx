import { Broadcast, CheckCircle, Cpu, Globe, PhoneCall, ShieldWarning, User } from '@phosphor-icons/react'
import { SafeEvidenceImage } from '@/components/SafeEvidenceImage'
import type { ActivityLog, RawReport, TrustStatus } from '@/lib/supabase'

const TRUST_META: Record<TrustStatus, { label: string; style: string; flagged: boolean }> = {
  verified: {
    label: 'VERIFIED',
    style: 'border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981]',
    flagged: false,
  },
  corroborated: {
    label: 'CORROBORATED',
    style: 'border-white/25 bg-white/10 text-[#F4F4F5]',
    flagged: false,
  },
  flagged_stale: {
    label: 'QUARANTINED · STALE',
    style: 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#F59E0B]',
    flagged: true,
  },
  flagged_mismatch: {
    label: 'QUARANTINED · GPS',
    style: 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#F59E0B]',
    flagged: true,
  },
  flagged_burst: {
    label: 'QUARANTINED · BURST',
    style: 'border-[#F59E0B]/45 bg-[#F59E0B]/10 text-[#F59E0B]',
    flagged: true,
  },
}

function ChannelIcon({ channel }: { channel: RawReport['source_channel'] }) {
  if (channel === 'iot_sim') return <Cpu weight="regular" className="size-3.5 text-[#F4F4F5]" />
  if (channel === 'social_feed') return <Globe weight="regular" className="size-3.5 text-[#F59E0B]" />
  if (channel === 'helpline') return <PhoneCall weight="regular" className="size-3.5 text-[#10B981]" />
  return <User weight="regular" className="size-3.5 text-[#A1A1AA]" />
}

export function SignalsTabContent({
  incidentId,
  reports,
  overridingReportId,
  onOverrideTrust,
}: {
  incidentId: string
  reports: RawReport[]
  overridingReportId: string | null
  onOverrideTrust: (reportId: string, incidentId: string, nextStatus: 'verified' | 'flagged_stale') => void
}) {
  if (reports.length === 0) {
    return (
      <p className="rounded-[2px] border border-dashed border-white/[0.1] p-6 text-center font-mono-kpi text-xs text-[#71717A]">
        No raw signals attached to this cluster yet.
      </p>
    )
  }

  return (
    <div className="space-y-2.5">
      {reports.map((report) => {
        const meta = TRUST_META[report.trust_status]
        return (
          <div
            key={report.id}
            className={[
              'rounded-[2px] border p-3 text-xs',
              meta.flagged
                ? 'border-dashed border-[#F59E0B]/40 bg-[#111113]/60 opacity-75'
                : 'border-white/[0.14] bg-[#111113]',
            ].join(' ')}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-medium text-[#F4F4F5]">
                <ChannelIcon channel={report.source_channel} />
                <span>{report.reporter_name}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-[2px] border border-white/[0.08] bg-[#09090B] px-1.5 py-0.5 font-mono-kpi text-[10px] text-[#A1A1AA]">
                  {report.trust_weight.toFixed(1)}x WEIGHT
                </span>
                <span className={`rounded-[2px] border px-1.5 py-0.5 font-mono-kpi text-[10px] ${meta.style}`}>
                  {meta.label}
                </span>
              </div>
            </div>

            <p className="mt-2 leading-relaxed text-[#A1A1AA]">{report.text_body}</p>

            {report.media_url && (
              <SafeEvidenceImage
                src={report.media_url}
                alt="Signal attachment"
                className="mt-2 h-24 w-full"
              />
            )}

            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.08] pt-2">
              <span className="truncate font-mono-kpi text-[10px] text-[#71717A]">
                {report.trust_reason ?? 'Spatial trust evaluated'}
              </span>
              <button
                type="button"
                disabled={overridingReportId === report.id}
                onClick={() =>
                  onOverrideTrust(report.id, incidentId, meta.flagged ? 'verified' : 'flagged_stale')
                }
                className="tactile-press inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-[2px] border border-white/[0.12] bg-[#18181B] px-2.5 font-mono-kpi text-[10px] text-[#F4F4F5] hover:border-white/25 disabled:opacity-40"
              >
                {meta.flagged ? (
                  <>
                    <CheckCircle className="size-3 text-[#10B981]" /> Verify
                  </>
                ) : (
                  <>
                    <ShieldWarning className="size-3 text-[#F59E0B]" /> Quarantine
                  </>
                )}
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function AuditTabContent({ logs }: { logs: ActivityLog[] }) {
  if (logs.length === 0) {
    return (
      <p className="rounded-[2px] border border-dashed border-white/[0.1] p-6 text-center font-mono-kpi text-xs text-[#71717A]">
        No audit entries recorded for this incident.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      {logs.map((log) => (
        <div
          key={log.id}
          className="rounded-[2px] border border-white/[0.08] bg-[#111113] p-3 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Broadcast weight="regular" className="size-3.5 text-[#F4F4F5]" />
              <span className="font-mono-kpi font-semibold text-[#F4F4F5]">{log.action}</span>
            </div>
            <span className="rounded-[2px] border border-white/[0.1] bg-[#09090B] px-1.5 py-0.5 font-mono-kpi text-[10px] text-[#71717A] uppercase">
              {log.actor_role}
            </span>
          </div>
          <p className="mt-1 font-mono-kpi text-[10px] text-[#71717A]">
            {new Date(log.created_at).toLocaleTimeString()} · {JSON.stringify(log.details)}
          </p>
        </div>
      ))}
    </div>
  )
}
