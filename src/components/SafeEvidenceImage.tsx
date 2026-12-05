import { useState } from 'react'
import { ImageBroken } from '@phosphor-icons/react'

interface SafeEvidenceImageProps {
  src: string | null | undefined
  alt: string
  className?: string
  emptyLabel?: string
}

const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/+$/, '') ?? ''
const ALLOWED_STORAGE_PREFIX = SUPABASE_URL
  ? `${SUPABASE_URL}/storage/v1/object/public/hazard-proofs/`
  : ''
const SAFE_DATA_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/

function isAllowedEvidenceSrc(src: string | null | undefined): src is string {
  if (!src || typeof src !== 'string') return false
  if (SAFE_DATA_IMAGE_RE.test(src)) return true
  if (ALLOWED_STORAGE_PREFIX && src.startsWith(ALLOWED_STORAGE_PREFIX)) return true
  return false
}

export function SafeEvidenceImage({
  src,
  alt,
  className = 'h-24 w-full',
  emptyLabel = 'No media attached',
}: SafeEvidenceImageProps) {
  const [failed, setFailed] = useState(false)
  const allowed = isAllowedEvidenceSrc(src)

  if (!src || !allowed || failed) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center gap-1 rounded border border-white/[0.08] bg-[#0B0E14] text-[#64748B]`}
      >
        <ImageBroken weight="light" className="size-5" />
        <span className="font-mono-kpi text-[10px]">
          {!src ? emptyLabel : !allowed ? 'Untrusted media blocked' : 'Image unavailable'}
        </span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded border border-white/[0.08] object-cover`}
    />
  )
}
