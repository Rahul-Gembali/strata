import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null

export type RiskZoneType =
  | 'flood_pocket'
  | 'power_grid'
  | 'hospital'
  | 'school'
  | 'blocked_road'

export interface RiskZoneGeoJson {
  type: 'Feature'
  properties: {
    name: string
    zone_type: RiskZoneType
  }
  geometry: {
    type: 'Polygon'
    coordinates: number[][][]
  }
}

export interface RiskZone {
  id: string
  name: string
  zone_type: RiskZoneType
  severity_weight: number
  geojson: RiskZoneGeoJson
  center_lat: number
  center_lng: number
}

export interface ScoreBreakdownItem {
  label: string
  points: number
  type: 'hazard' | 'proximity' | 'signal' | 'zone' | 'compound' | 'trust' | 'multiplier' | 'penalty'
}

export type HazardType =
  | 'waterlogging'
  | 'electrical'
  | 'toxic_drain'
  | 'heat_aqi'
  | 'road_block'
  | 'compounded'

export type IncidentStatus = 'open' | 'dispatched' | 'in_progress' | 'resolved'

export interface Incident {
  id: string
  title: string
  hazard_type: HazardType
  status: IncidentStatus
  lat: number
  lng: number
  ward_name: string
  priority_score: number
  confidence_score: number
  report_count: number
  is_compounded: boolean
  linked_incident_ids: string[]
  score_breakdown: ScoreBreakdownItem[]
  ai_summary: string | null
  created_at: string
  updated_at: string
}

export type SourceChannel = 'citizen_web' | 'social_feed' | 'iot_sim' | 'helpline'

export type TrustStatus =
  | 'verified'
  | 'corroborated'
  | 'flagged_stale'
  | 'flagged_mismatch'
  | 'flagged_burst'

export interface RawReport {
  id: string
  incident_id: string | null
  source_channel: SourceChannel
  reporter_name: string
  text_body: string
  media_url: string | null
  media_hash: string | null
  lat: number
  lng: number
  trust_status: TrustStatus
  trust_reason: string | null
  trust_weight: number
  created_at: string
}

export type UnitStatus = 'available' | 'en_route' | 'on_scene'

export interface ResponseUnit {
  id: string
  callsign: string
  skills: string[]
  status: UnitStatus
  lat: number
  lng: number
  active_incident_id: string | null
}

export interface ProofMetadata {
  captured_at: string
  lat: number
  lng: number
  sha256?: string
  device_note?: string
  offline_queued?: boolean
}

export type DispatchStatus = 'assigned' | 'arrived' | 'verified_closed'

export interface Dispatch {
  id: string
  incident_id: string
  unit_id: string
  route_warning: string | null
  before_proof_url: string | null
  before_proof_meta: ProofMetadata | null
  after_proof_url: string | null
  after_proof_meta: ProofMetadata | null
  client_sync_id: string
  status: DispatchStatus
  updated_at: string
}

export type ActorRole = 'ai_triage' | 'commander' | 'responder' | 'simulator'

export interface ActivityLog {
  id: string
  incident_id: string | null
  actor_role: ActorRole
  action: string
  details: Record<string, unknown>
  created_at: string
}

export async function resetDemoState(): Promise<{ error: string | null }> {
  if (!supabase) {
    return { error: 'Supabase is not configured' }
  }
  const { error } = await supabase.rpc('reset_demo_state')
  return { error: error ? error.message : null }
}

export type IngestSignalPayload =
  | {
      text_body: string
      source_channel: SourceChannel
      reporter_name: string
      lat: number
      lng: number
      media_url?: string | null
      media_hash?: string | null
      claimed_timestamp?: string
      actor_role?: ActorRole
    }
  | {
      surge_event_id: number
    }

export interface IngestSignalResponse {
  ok: boolean
  incident?: Incident | null
  raw_report?: RawReport
  compounded_alert?: Incident | null
  clustered?: boolean
  quarantined?: boolean
  used_fallback?: boolean
  error?: string
}

export async function ingestSignal(
  payload: IngestSignalPayload,
): Promise<{ data: IngestSignalResponse | null; error: string | null }> {
  if (!supabase) {
    return { data: null, error: 'Supabase is not configured' }
  }
  const { data, error } = await supabase.functions.invoke<IngestSignalResponse>('ingest-signal', {
    body: payload,
  })
  if (error) {
    return { data: null, error: error.message }
  }
  if (!data?.ok) {
    return { data: data ?? null, error: data?.error ?? 'Ingestion failed' }
  }
  return { data, error: null }
}
