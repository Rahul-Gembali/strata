import type { RiskZone, RiskZoneType } from '@/lib/supabase'

export const VIZAG_CENTER: [number, number] = [17.724, 83.314]

export const RISK_ZONE_STYLE_MAP: Record<
  RiskZoneType,
  { label: string; color: string; fillOpacity: number; dashArray?: string }
> = {
  flood_pocket: {
    label: 'Flood Pocket',
    color: '#38BDF8',
    fillOpacity: 0.2,
  },
  power_grid: {
    label: 'HV Power Corridor',
    color: '#F59E0B',
    fillOpacity: 0.18,
    dashArray: '6 4',
  },
  hospital: {
    label: 'Hospital Buffer',
    color: '#10B981',
    fillOpacity: 0.16,
  },
  school: {
    label: 'School Safety Zone',
    color: '#F59E0B',
    fillOpacity: 0.14,
  },
  blocked_road: {
    label: 'Blocked Arterial',
    color: '#EF4444',
    fillOpacity: 0.24,
    dashArray: '4 4',
  },
}

function makeZone(
  id: string,
  name: string,
  zone_type: RiskZoneType,
  severity_weight: number,
  center_lat: number,
  center_lng: number,
  ringLngLat: number[][],
): RiskZone {
  return {
    id,
    name,
    zone_type,
    severity_weight,
    center_lat,
    center_lng,
    geojson: {
      type: 'Feature',
      properties: { name, zone_type },
      geometry: {
        type: 'Polygon',
        coordinates: [ringLngLat],
      },
    },
  }
}

export const RISK_ZONES: RiskZone[] = [
  makeZone(
    'rz-jagadamba-flood',
    'Jagadamba Low-Lying Flood Pocket',
    'flood_pocket',
    22,
    17.7126,
    83.3016,
    [
      [83.2978, 17.7151],
      [83.3044, 17.7155],
      [83.3056, 17.7104],
      [83.2986, 17.7098],
      [83.2978, 17.7151],
    ],
  ),
  makeZone(
    'rz-beach-outfall',
    'Beach Road Drainage Outfall Basin',
    'flood_pocket',
    24,
    17.7185,
    83.326,
    [
      [83.3224, 17.7212],
      [83.3292, 17.722],
      [83.3298, 17.7159],
      [83.323, 17.7152],
      [83.3224, 17.7212],
    ],
  ),
  makeZone(
    'rz-maddilapalem-grid',
    'Maddilapalem 33kV High-Voltage Corridor',
    'power_grid',
    28,
    17.7351,
    83.321,
    [
      [83.3168, 17.7372],
      [83.3254, 17.7376],
      [83.325, 17.7332],
      [83.3164, 17.7328],
      [83.3168, 17.7372],
    ],
  ),
  makeZone(
    'rz-kgh-buffer',
    'King George Hospital Critical Buffer',
    'hospital',
    30,
    17.7056,
    83.3046,
    [
      [83.3012, 17.7082],
      [83.3081, 17.7084],
      [83.3083, 17.7031],
      [83.301, 17.7029],
      [83.3012, 17.7082],
    ],
  ),
  makeZone(
    'rz-mvp-school',
    'MVP Colony Sector-4 School Zone',
    'school',
    20,
    17.7445,
    83.3375,
    [
      [83.3341, 17.7471],
      [83.3408, 17.7473],
      [83.3411, 17.742],
      [83.334, 17.7418],
      [83.3341, 17.7471],
    ],
  ),
  makeZone(
    'rz-rtc-underpass',
    'RTC Complex Underpass Blocked Segment',
    'blocked_road',
    26,
    17.7263,
    83.3075,
    [
      [83.3044, 17.7282],
      [83.3108, 17.7283],
      [83.3106, 17.7244],
      [83.3042, 17.7243],
      [83.3044, 17.7282],
    ],
  ),
]
