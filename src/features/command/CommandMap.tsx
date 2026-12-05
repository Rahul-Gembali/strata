import { useEffect } from 'react'
import type { GeoJsonObject } from 'geojson'
import L from 'leaflet'
import { GeoJSON, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { RISK_ZONE_STYLE_MAP, VIZAG_CENTER } from '@/lib/geoData'
import type { LayerToggles } from '@/features/command/useCommandCenter'
import type { Incident, ResponseUnit, RiskZone } from '@/lib/supabase'

interface CommandMapProps {
  incidents: Incident[]
  units: ResponseUnit[]
  riskZones: RiskZone[]
  selectedIncident: Incident | null
  layerToggles: LayerToggles
  onToggleLayer: (key: keyof LayerToggles) => void
  onSelectIncident: (id: string) => void
}

function MapFlyController({ target }: { target: Incident | null }) {
  const map = useMap()
  useEffect(() => {
    if (!target) return
    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 14), { duration: 0.7 })
  }, [map, target])
  return null
}

function makeIncidentIcon(inc: Incident, isSelected: boolean): L.DivIcon {
  const ringClass = isSelected ? 'ring-2 ring-white' : ''
  if (inc.status === 'resolved') {
    return L.divIcon({
      className: '',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
      html: `<div class="flex size-6 items-center justify-center rounded-full border border-[#10B981] bg-[#0B0E14] text-[#10B981] shadow ${ringClass}">✓</div>`,
    })
  }
  if (inc.is_compounded) {
    return L.divIcon({
      className: '',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      html: `<div class="relative flex size-8 items-center justify-center"><span class="strata-radar-pulse absolute inset-0 rounded-full bg-[#EF4444]/50"></span><span class="relative flex size-4 items-center justify-center rounded-full border-2 border-white bg-[#EF4444] shadow-lg ${ringClass}"></span></div>`,
    })
  }
  const color = inc.priority_score >= 80 ? '#EF4444' : inc.priority_score >= 50 ? '#F59E0B' : '#38BDF8'
  return L.divIcon({
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div class="size-4 rounded-full border-2 border-[#0B0E14] shadow-md ${ringClass}" style="background:${color}"></div>`,
  })
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function makeUnitIcon(unit: ResponseUnit): L.DivIcon {
  const color = unit.status === 'available' ? '#10B981' : '#38BDF8'
  const safeCallsign = escapeHtml(unit.callsign)
  return L.divIcon({
    className: '',
    iconSize: [110, 22],
    iconAnchor: [55, 11],
    html: `<div class="inline-flex items-center gap-1 rounded border border-white/15 bg-[#111622]/95 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F1F5F9] shadow"><span class="size-1.5 rounded-full" style="background:${color}"></span>${safeCallsign}</div>`,
  })
}

export function CommandMap({
  incidents,
  units,
  riskZones,
  selectedIncident,
  layerToggles,
  onToggleLayer,
  onSelectIncident,
}: CommandMapProps) {
  const visibleZones = riskZones.filter((z) => layerToggles[z.zone_type])
  const toggleChips = [
    { label: 'Flood', active: layerToggles.flood_pocket, onClick: () => onToggleLayer('flood_pocket') },
    { label: '33kV Grid', active: layerToggles.power_grid, onClick: () => onToggleLayer('power_grid') },
    {
      label: 'Critical',
      active: layerToggles.hospital && layerToggles.school,
      onClick: () => {
        onToggleLayer('hospital')
        onToggleLayer('school')
      },
    },
    { label: 'Blocked Roads', active: layerToggles.blocked_road, onClick: () => onToggleLayer('blocked_road') },
    { label: 'Units', active: layerToggles.units, onClick: () => onToggleLayer('units') },
  ]

  return (
    <div className="relative h-[calc(100vh-29rem)] min-h-[380px] flex-1 bg-[#0B0E14] lg:h-full">
      <MapContainer center={VIZAG_CENTER} zoom={13} scrollWheelZoom className="h-full w-full">
        <TileLayer
          attribution='&copy; OpenStreetMap contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapFlyController target={selectedIncident} />

        {visibleZones.map((zone) => {
          const style = RISK_ZONE_STYLE_MAP[zone.zone_type]
          return (
            <GeoJSON
              key={zone.id}
              data={zone.geojson as GeoJsonObject}
              style={{
                color: style.color,
                weight: 1,
                opacity: 0.85,
                fillColor: style.color,
                fillOpacity: style.fillOpacity,
                dashArray: style.dashArray,
              }}
            >
              <Tooltip sticky className="strata-map-tooltip">
                <span className="font-semibold">{zone.name}</span>{' '}
                <span className="font-mono-kpi text-[#38BDF8]">+{zone.severity_weight}</span>
              </Tooltip>
            </GeoJSON>
          )
        })}

        {layerToggles.units &&
          units.map((unit) => {
            const target = unit.active_incident_id
              ? incidents.find((i) => i.id === unit.active_incident_id)
              : null
            return (
              <div key={unit.id}>
                {target && unit.status !== 'available' && (
                  <Polyline
                    positions={[
                      [unit.lat, unit.lng],
                      [target.lat, target.lng],
                    ]}
                    pathOptions={{
                      color: unit.status === 'en_route' ? '#38BDF8' : '#F59E0B',
                      weight: 2,
                      dashArray: '6 6',
                    }}
                  />
                )}
                <Marker position={[unit.lat, unit.lng]} icon={makeUnitIcon(unit)}>
                  <Tooltip className="strata-map-tooltip">
                    <span className="font-mono-kpi font-semibold">{unit.callsign}</span> · {unit.status}
                  </Tooltip>
                </Marker>
              </div>
            )
          })}

        {incidents.map((inc) => (
          <Marker
            key={inc.id}
            position={[inc.lat, inc.lng]}
            icon={makeIncidentIcon(inc, inc.id === selectedIncident?.id)}
            eventHandlers={{ click: () => onSelectIncident(inc.id) }}
          >
            <Tooltip className="strata-map-tooltip">
              <div className="space-y-0.5">
                <div className="font-semibold">{inc.title}</div>
                <div className="font-mono-kpi text-[11px] text-[#94A3B8]">
                  P{inc.priority_score} · {inc.report_count} signals · {inc.ward_name}
                </div>
              </div>
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>

      <div className="absolute top-3 right-3 z-[400] flex flex-wrap justify-end gap-1.5">
        {toggleChips.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={chip.onClick}
            className={[
              'min-h-[32px] rounded-[2px] border px-2.5 py-1 font-mono-kpi text-[11px] font-medium backdrop-blur-md transition-colors',
              chip.active
                ? 'border-white/[0.22] bg-[#111113]/95 text-[#F4F4F5]'
                : 'border-white/[0.08] bg-[#09090B]/85 text-[#71717A] hover:text-[#F4F4F5]',
            ].join(' ')}
          >
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  )
}
