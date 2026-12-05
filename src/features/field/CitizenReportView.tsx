import { useState, type ChangeEvent, type FormEvent } from 'react'
import {
  Camera,
  CheckCircle,
  Crosshair,
  PaperPlaneTilt,
  ShieldWarning,
  WarningOctagon,
} from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { TacticalFrame } from '@/components/ui/tactical-frame'
import { Textarea } from '@/components/ui/textarea'
import type { CitizenReceipt } from '@/features/field/useFieldOps'
import { foley } from '@/lib/foley'
import type { SourceChannel } from '@/lib/supabase'

interface CitizenReportViewProps {
  submitting: boolean
  onCompressFile: (file: File) => Promise<string>
  onCaptureDemoPhoto: (tag: string, subtitle: string) => string
  onSubmitReport: (params: {
    reporter_name: string
    text_body: string
    source_channel: SourceChannel
    lat: number
    lng: number
    mediaDataUrl?: string | null
    media_hash?: string | null
    claimed_timestamp?: string
  }) => Promise<CitizenReceipt | null>
}

const HAZARD_INTENTS = [
  { label: 'Waterlogging', sample: 'Knee-deep stormwater pooling across road lanes, vehicles stalling.' },
  { label: 'Downed Live Wire', sample: '33kV overhead wire sparking near flooded roadside pole.' },
  { label: 'Toxic Drain', sample: 'Foul chemical effluent overflowing from blocked storm drain culvert.' },
  { label: 'Heat / AQI', sample: 'Dense smoke haze and extreme heat pocket near public walkway.' },
  { label: 'Blocked Road', sample: 'Fallen tree and debris blocking two lanes of main corridor.' },
]

const VIZAG_PRESETS = [
  { label: 'Jagadamba', lat: 17.7126, lng: 83.3016 },
  { label: 'Maddilapalem 33kV', lat: 17.7351, lng: 83.321 },
  { label: 'KGH Hospital', lat: 17.7056, lng: 83.3046 },
  { label: 'Beach Road', lat: 17.7185, lng: 83.326 },
  { label: 'MVP Colony', lat: 17.7445, lng: 83.3375 },
  { label: 'RTC Complex', lat: 17.7263, lng: 83.3075 },
]

const SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.8 }

export function CitizenReportView({
  submitting,
  onCompressFile,
  onCaptureDemoPhoto,
  onSubmitReport,
}: CitizenReportViewProps) {
  const [reporterName, setReporterName] = useState('Citizen Observer')
  const [selectedIntent, setSelectedIntent] = useState<string | null>(null)
  const [textBody, setTextBody] = useState('')
  const [coords, setCoords] = useState({ lat: 17.7126, lng: 83.3016 })
  const [mediaDataUrl, setMediaDataUrl] = useState<string | null>(null)
  const [mediaHash, setMediaHash] = useState<string | null>(null)
  const [claimedTimestamp, setClaimedTimestamp] = useState<string | undefined>(undefined)
  const [receipt, setReceipt] = useState<CitizenReceipt | null>(null)

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const [compressed, buffer] = await Promise.all([
      onCompressFile(file),
      file.arrayBuffer(),
    ])
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
    setMediaDataUrl(compressed)
    setMediaHash(`sha256:${hex}`)
    setClaimedTimestamp(new Date().toISOString())
  }

  function handleUseGps() {
    foley.unlock()
    foley.click(940, 0.05)
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({
        lat: Number(pos.coords.latitude.toFixed(5)),
        lng: Number(pos.coords.longitude.toFixed(5)),
      })
    })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    foley.unlock()
    foley.click(1060, 0.05)
    const result = await onSubmitReport({
      reporter_name: reporterName,
      text_body: textBody,
      source_channel: 'citizen_web',
      lat: coords.lat,
      lng: coords.lng,
      mediaDataUrl,
      media_hash: mediaHash,
      claimed_timestamp: claimedTimestamp,
    })
    if (result) {
      foley.stamp()
      setReceipt(result)
      setTextBody('')
      setSelectedIntent(null)
      setMediaDataUrl(null)
      setMediaHash(null)
      setClaimedTimestamp(undefined)
    }
  }

  return (
    <div className="space-y-4">
      <TacticalFrame className="rounded-[2px] bg-[#111113]">
        <div className="border-b border-white/[0.08] px-4 py-3">
          <p className="font-mono-kpi text-[10px] tracking-[0.12em] text-[#71717A] uppercase">
            CITIZEN UPLINK // 10-SECOND REPORT
          </p>
          <h2 className="font-heading mt-0.5 text-base font-semibold text-[#F4F4F5]">
            Submit Urban Hazard Telemetry
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="divide-y divide-white/[0.08]">
          <div className="space-y-3 p-4">
            <div className="space-y-1.5">
              <Label htmlFor="reporter-name" className="font-mono-kpi text-[10px] tracking-wider text-[#71717A] uppercase">
                Reporter Name
              </Label>
              <Input
                id="reporter-name"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                className="min-h-[44px] rounded-[2px] border-white/[0.1] bg-[#09090B] text-sm text-[#F4F4F5]"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="font-mono-kpi text-[10px] tracking-wider text-[#71717A] uppercase">
                Quick Hazard Intent
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {HAZARD_INTENTS.map((item) => {
                  const active = selectedIntent === item.label
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        foley.unlock()
                        foley.click(880, 0.045)
                        setSelectedIntent(item.label)
                        if (!textBody.trim()) setTextBody(item.sample)
                      }}
                      className={[
                        'relative min-h-[44px] rounded-[2px] border px-3 text-xs font-medium transition-colors',
                        active
                          ? 'border-white/30 bg-[#18181B] text-[#F4F4F5]'
                          : 'border-white/[0.08] bg-[#09090B] text-[#A1A1AA] hover:text-[#F4F4F5]',
                      ].join(' ')}
                    >
                      {item.label}
                      {active && (
                        <span className="absolute right-2 bottom-0 left-2 h-[2px] bg-[#FF4500]" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hazard-desc" className="font-mono-kpi text-[10px] tracking-wider text-[#71717A] uppercase">
                Observation Details
              </Label>
              <Textarea
                id="hazard-desc"
                rows={3}
                value={textBody}
                onChange={(e) => setTextBody(e.target.value)}
                placeholder="Describe water depth, electrical sparks, blocked lanes, or landmark..."
                className="rounded-[2px] border-white/[0.1] bg-[#09090B] text-sm text-[#F4F4F5] placeholder:text-[#71717A]"
              />
            </div>
          </div>

          <div className="space-y-2.5 p-4">
            <div className="flex items-center justify-between gap-2">
              <Label className="font-mono-kpi text-[10px] tracking-wider text-[#71717A] uppercase">
                Geolocation Pin
              </Label>
              <span className="font-mono-kpi text-[11px] text-[#F4F4F5]">
                {coords.lat.toFixed(4)}°N · {coords.lng.toFixed(4)}°E
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={handleUseGps}
                className="tactile-press inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-white/[0.16] bg-[#18181B] px-3 font-mono-kpi text-[11px] text-[#F4F4F5] hover:border-white/30"
              >
                <Crosshair className="size-3.5 text-[#FF4500]" /> Use My GPS
              </button>

              {VIZAG_PRESETS.map((preset) => {
                const active = coords.lat === preset.lat && coords.lng === preset.lng
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      foley.unlock()
                      foley.click(920, 0.04)
                      setCoords({ lat: preset.lat, lng: preset.lng })
                    }}
                    className={[
                      'relative min-h-[44px] rounded-[2px] border px-3 text-xs transition-colors',
                      active
                        ? 'border-white/30 bg-[#18181B] font-medium text-[#F4F4F5]'
                        : 'border-white/[0.08] bg-[#09090B] text-[#71717A] hover:text-[#F4F4F5]',
                    ].join(' ')}
                  >
                    {preset.label}
                    {active && (
                      <span className="absolute right-2 bottom-0 left-2 h-[2px] bg-[#FF4500]" />
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-2.5 p-4">
            <Label className="font-mono-kpi text-[10px] tracking-wider text-[#71717A] uppercase">
              Photo Evidence &amp; Trust Check
            </Label>

            <div className="flex flex-wrap items-center gap-2">
              <label className="tactile-press inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[2px] border border-white/[0.12] bg-[#09090B] px-3 text-xs font-medium text-[#F4F4F5] hover:border-white/25">
                <Camera weight="regular" className="size-4 text-[#A1A1AA]" />
                Capture Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  foley.unlock()
                  foley.click(960, 0.045)
                  setMediaDataUrl(onCaptureDemoPhoto('CITIZEN', 'Live Field Observation'))
                  setMediaHash(`sha256:fresh-${Date.now()}`)
                  setClaimedTimestamp(new Date().toISOString())
                }}
                className="tactile-press min-h-[44px] rounded-[2px] border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981]"
              >
                Fresh Field Sample
              </button>

              <button
                type="button"
                onClick={() => {
                  foley.unlock()
                  foley.click(640, 0.045)
                  setMediaDataUrl(onCaptureDemoPhoto('ARCHIVE', 'Recycled 2024 Cyclone Clip'))
                  setMediaHash('sha256:archive-2024-cyclone-88a1')
                  setClaimedTimestamp(new Date(Date.now() - 14 * 3600 * 1000).toISOString())
                }}
                className="tactile-press min-h-[44px] rounded-[2px] border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 text-xs font-medium text-[#F59E0B]"
              >
                Test Stale Photo Trap
              </button>
            </div>

            {mediaDataUrl && (
              <div className="flex items-center gap-3 rounded-[2px] border border-white/[0.08] bg-[#09090B] p-2.5">
                <div className="relative shrink-0 p-1">
                  <span className="pointer-events-none absolute top-0 left-0 size-2 border-t border-l border-white/45" />
                  <span className="pointer-events-none absolute top-0 right-0 size-2 border-t border-r border-white/45" />
                  <span className="pointer-events-none absolute bottom-0 left-0 size-2 border-b border-l border-white/45" />
                  <span className="pointer-events-none absolute right-0 bottom-0 size-2 border-r border-b border-white/45" />
                  <img src={mediaDataUrl} alt="Preview" className="h-12 w-20 object-cover" />
                </div>
                <span className="truncate font-mono-kpi text-[11px] text-[#A1A1AA]">{mediaHash}</span>
              </div>
            )}
          </div>

          <div className="p-4">
            <motion.button
              type="submit"
              layout
              disabled={submitting || !textBody.trim()}
              whileTap={{ scale: 0.97 }}
              transition={SPRING}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[2px] bg-[#F4F4F5] px-4 text-sm font-semibold text-[#09090B] hover:bg-[#F4F4F5]/90 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting ? (
                <span className="relative flex size-4 items-center justify-center rounded-full border border-[#09090B]/25">
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-0"
                  >
                    <span className="absolute -top-[2px] left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[#FF4500]" />
                  </motion.span>
                </span>
              ) : (
                <PaperPlaneTilt weight="bold" className="size-4" />
              )}
              {submitting ? 'Triaging Signal via Gemini 4 Hydrogen...' : 'Submit Hazard Report'}
            </motion.button>
          </div>
        </form>
      </TacticalFrame>

      <AnimatePresence mode="wait">
        {receipt && (
          <motion.div
            key={receipt.clientSyncId ?? receipt.response?.incident?.id ?? 'receipt'}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SPRING}
          >
            <TacticalFrame className="rounded-[2px] bg-[#111113] p-4 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
                <span className="flex items-center gap-1.5 font-mono-kpi text-[11px] font-semibold text-[#F4F4F5]">
                  <CheckCircle weight="duotone" className="size-4 text-[#10B981]" />
                  {receipt.queued ? 'QUEUED LOCALLY (DEAD ZONE)' : 'LIVE TRIAGE RECEIPT'}
                </span>
                {receipt.response?.incident && (
                  <span
                    className={[
                      'rounded-[2px] border px-2 py-0.5 font-mono-kpi text-[11px] font-semibold',
                      receipt.response.compounded_alert
                        ? 'border-[#FF4500]/50 bg-[#FF4500]/15 text-[#FF4500]'
                        : 'border-white/[0.16] bg-[#18181B] text-[#F4F4F5]',
                    ].join(' ')}
                  >
                    {receipt.response.compounded_alert
                      ? 'COMPOUNDED'
                      : receipt.response.clustered
                        ? 'CLUSTERED'
                        : 'NEW'}{' '}
                    · P{receipt.response.incident.priority_score}
                  </span>
                )}
              </div>

              <div className="pt-2.5">
                {receipt.queued ? (
                  <p className="font-mono-kpi text-[11px] text-[#F59E0B]">
                    Sync ID: {receipt.clientSyncId} · Auto-syncs when back online.
                  </p>
                ) : (
                  receipt.response && (
                    receipt.response.quarantined || !receipt.response.incident ? (
                      <div className="space-y-1.5 rounded-[2px] border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2.5 text-[#F59E0B]">
                        <p className="font-semibold">
                          Signal Quarantined — Blocked From Active Triage Feed
                        </p>
                        {receipt.response.raw_report?.trust_reason && (
                          <p className="text-[11px] opacity-90">
                            {receipt.response.raw_report.trust_reason}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5 text-[#A1A1AA]">
                        <p className="text-[#F4F4F5]">
                          <span className="font-semibold">{receipt.response.incident.title}</span> ·{' '}
                          {receipt.response.clustered
                            ? 'Merged into existing cluster'
                            : 'Created new cluster'}
                        </p>
                        {receipt.response.raw_report?.trust_status.startsWith('flagged_') && (
                          <p className="flex items-center gap-1 text-[#F59E0B]">
                            <ShieldWarning className="size-3.5" />
                            Trust Warning ({receipt.response.raw_report.trust_status}):{' '}
                            {receipt.response.raw_report.trust_reason}
                          </p>
                        )}
                        {receipt.response.compounded_alert && (
                          <p className="flex items-center gap-1 font-semibold text-[#FF4500]">
                            <WarningOctagon weight="bold" className="size-3.5" />
                            Compounded Critical Alert Triggered:{' '}
                            {receipt.response.compounded_alert.title}
                          </p>
                        )}
                      </div>
                    )
                  )
                )}
              </div>
            </TacticalFrame>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
