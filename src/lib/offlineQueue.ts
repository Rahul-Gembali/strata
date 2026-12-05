import type { ProofMetadata, SourceChannel } from '@/lib/supabase'

export const OFFLINE_QUEUE_STORAGE_KEY = 'strata_offline_queue_v1'

export type OfflineQueueItem =
  | {
      kind: 'CITIZEN_REPORT'
      clientSyncId: string
      queuedAt: string
      payload: {
        text_body: string
        source_channel: SourceChannel
        reporter_name: string
        lat: number
        lng: number
        mediaDataUrl?: string | null
        media_hash?: string | null
        claimed_timestamp?: string
      }
    }
  | {
      kind: 'RESPONDER_ARRIVE'
      clientSyncId: string
      queuedAt: string
      payload: {
        dispatchId: string
        incidentId: string
        unitId: string
        lat: number
        lng: number
        capturedAt: string
      }
    }
  | {
      kind: 'RESPONDER_CLOSE'
      clientSyncId: string
      queuedAt: string
      payload: {
        dispatchId: string
        incidentId: string
        unitId: string
        beforeProofDataUrl: string
        beforeMeta: ProofMetadata
        afterProofDataUrl: string
        afterMeta: ProofMetadata
      }
    }

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isValidCoords(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  )
}

function isValidProofMeta(meta: unknown): meta is ProofMetadata {
  if (!meta || typeof meta !== 'object') return false
  const m = meta as Record<string, unknown>
  return isNonEmptyString(m.captured_at) && isValidCoords(m.lat, m.lng)
}

function isValidOfflineQueueItem(item: unknown): item is OfflineQueueItem {
  if (!item || typeof item !== 'object') return false
  const candidate = item as Record<string, unknown>
  if (!isNonEmptyString(candidate.clientSyncId) || !isNonEmptyString(candidate.queuedAt)) {
    return false
  }
  const payload = candidate.payload as Record<string, unknown> | undefined
  if (!payload || typeof payload !== 'object') return false

  if (candidate.kind === 'CITIZEN_REPORT') {
    return (
      isNonEmptyString(payload.text_body) &&
      isNonEmptyString(payload.source_channel) &&
      typeof payload.reporter_name === 'string' &&
      isValidCoords(payload.lat, payload.lng)
    )
  }
  if (candidate.kind === 'RESPONDER_ARRIVE') {
    return (
      isNonEmptyString(payload.dispatchId) &&
      isNonEmptyString(payload.incidentId) &&
      isNonEmptyString(payload.unitId) &&
      isNonEmptyString(payload.capturedAt) &&
      isValidCoords(payload.lat, payload.lng)
    )
  }
  if (candidate.kind === 'RESPONDER_CLOSE') {
    return (
      isNonEmptyString(payload.dispatchId) &&
      isNonEmptyString(payload.incidentId) &&
      isNonEmptyString(payload.unitId) &&
      isNonEmptyString(payload.beforeProofDataUrl) &&
      isNonEmptyString(payload.afterProofDataUrl) &&
      isValidProofMeta(payload.beforeMeta) &&
      isValidProofMeta(payload.afterMeta)
    )
  }
  return false
}

export function getOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isValidOfflineQueueItem) : []
  } catch {
    return []
  }
}

function saveOfflineQueue(items: OfflineQueueItem[]): void {
  localStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(items))
}

export function enqueueOfflineAction(item: OfflineQueueItem): OfflineQueueItem[] {
  const existing = getOfflineQueue()
  const next = [...existing.filter((i) => i.clientSyncId !== item.clientSyncId), item]
  saveOfflineQueue(next)
  return next
}

export function removeOfflineAction(clientSyncId: string): OfflineQueueItem[] {
  const next = getOfflineQueue().filter((i) => i.clientSyncId !== clientSyncId)
  saveOfflineQueue(next)
  return next
}

export async function compressImageToDataUrl(file: File, maxWidth = 640): Promise<string> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Failed to decode image'))
      el.src = objectUrl
    })
    const scale = img.width > maxWidth ? maxWidth / img.width : 1
    const width = Math.max(1, Math.round(img.width * scale))
    const height = Math.max(1, Math.round(img.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D unavailable')
    ctx.drawImage(img, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', 0.72)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function createDemoSnapshotDataUrl(tag: string, subtitle: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 270
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  ctx.fillStyle = '#0B0E14'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'
  ctx.lineWidth = 2
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24)

  ctx.fillStyle = tag === 'AFTER' ? '#10B981' : '#F59E0B'
  ctx.font = 'bold 20px monospace'
  ctx.fillText(`STRATA // ${tag} PROOF`, 28, 56)

  ctx.fillStyle = '#F1F5F9'
  ctx.font = '14px sans-serif'
  ctx.fillText(subtitle.slice(0, 48), 28, 102)

  ctx.fillStyle = '#94A3B8'
  ctx.font = '12px monospace'
  ctx.fillText(`CAPTURED ${new Date().toISOString()}`, 28, 146)
  ctx.fillText('VIZAG URBAN CORRIDOR · FIELD VERIFIED', 28, 174)

  return canvas.toDataURL('image/jpeg', 0.72)
}
