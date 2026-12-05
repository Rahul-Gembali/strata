import type { Incident, ResponseUnit, RiskZone } from '@/lib/supabase'

const EARTH_RADIUS_M = 6_371_000
const MONSOON_SPEED_KMH = 24
const BLOCKED_ROAD_PROXIMITY_M = 300

export interface RankedUnit {
  unit: ResponseUnit
  skillMatch: boolean
  distanceKm: number
  etaMinutes: number
  routeWarning: string | null
}

export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function detectBlockedRouteWarning(
  unit: ResponseUnit,
  incident: Incident,
  blockedZones: RiskZone[],
): string | null {
  if (blockedZones.length === 0) return null
  const sampleFractions = [0.2, 0.35, 0.5, 0.65, 0.8]

  for (const zone of blockedZones) {
    for (const t of sampleFractions) {
      const sampleLat = unit.lat + (incident.lat - unit.lat) * t
      const sampleLng = unit.lng + (incident.lng - unit.lng) * t
      if (distanceMeters(sampleLat, sampleLng, zone.center_lat, zone.center_lng) <= BLOCKED_ROAD_PROXIMITY_M) {
        const shortName = zone.name.replace(' Blocked Segment', '')
        return `Blocked segment detected near ${shortName} — detour +6 min`
      }
    }
  }
  return null
}

export function rankUnitsForIncident(
  incident: Incident,
  units: ResponseUnit[],
  riskZones: RiskZone[],
): RankedUnit[] {
  const blockedZones = riskZones.filter((z) => z.zone_type === 'blocked_road')

  return units
    .map((unit) => {
      const distM = distanceMeters(unit.lat, unit.lng, incident.lat, incident.lng)
      const distanceKm = Number((distM / 1000).toFixed(2))
      const routeWarning = detectBlockedRouteWarning(unit, incident, blockedZones)
      const baseEta = Math.max(2, Math.round((distanceKm / MONSOON_SPEED_KMH) * 60))
      const etaMinutes = routeWarning ? baseEta + 6 : baseEta
      const skillMatch =
        unit.skills.includes(incident.hazard_type) ||
        (incident.is_compounded && unit.skills.includes('compounded'))

      return {
        unit,
        skillMatch,
        distanceKm,
        etaMinutes,
        routeWarning,
      }
    })
    .sort((a, b) => {
      const aAvail = a.unit.status === 'available' ? 0 : 1
      const bAvail = b.unit.status === 'available' ? 0 : 1
      if (aAvail !== bAvail) return aAvail - bAvail

      if (a.skillMatch !== b.skillMatch) return a.skillMatch ? -1 : 1
      return a.distanceKm - b.distanceKm
    })
}
