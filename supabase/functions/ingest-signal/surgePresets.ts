export interface SurgePreset {
  source_channel: 'citizen_web' | 'social_feed' | 'iot_sim' | 'helpline'
  reporter_name: string
  text_body: string
  lat: number
  lng: number
  media_hash?: string
  staleAgeHours?: number
}

const PRESETS: Record<number, SurgePreset> = {
  1: {
    source_channel: 'citizen_web',
    reporter_name: 'Ramesh Naidu',
    text_body: 'Knee-deep flash waterlogging starting near Maddilapalem bus depot, buses slowing down.',
    lat: 17.735,
    lng: 83.3208,
  },
  2: {
    source_channel: 'social_feed',
    reporter_name: '@vizag_updates',
    text_body: 'Stalled autos and overflowing storm drain blocking Maddilapalem junction lanes.',
    lat: 17.7353,
    lng: 83.3212,
  },
  3: {
    source_channel: 'social_feed',
    reporter_name: 'ForwardMsg_99',
    text_body: 'Forwarded flood video claiming Maddilapalem highway completely submerged.',
    media_hash: 'stale-vizag-2023-flood-hash',
    staleAgeHours: 18,
    lat: 17.7349,
    lng: 83.3209,
  },
  4: {
    source_channel: 'iot_sim',
    reporter_name: 'GVMC-SENS-M14',
    text_body: 'Drainage ultrasonic sensor alert: water level crossed 0.95m rising rapidly at Maddilapalem.',
    lat: 17.7352,
    lng: 83.321,
  },
  5: {
    source_channel: 'citizen_web',
    reporter_name: 'Dr. Kavitha S.',
    text_body: 'Ambulance entry lane flooding rapidly near King George Hospital main gate.',
    lat: 17.7058,
    lng: 83.3048,
  },
  6: {
    source_channel: 'social_feed',
    reporter_name: 'Anonymous_X',
    text_body: 'Massive flood inside MVP Colony Sector-4 right now, waist-deep water!',
    lat: 17.7126,
    lng: 83.3016,
  },
  7: {
    source_channel: 'helpline',
    reporter_name: 'Suresh Babu',
    text_body: 'Heavy tree branch snapped sparking 33kV power line onto wet flooded road near Maddilapalem substation.',
    lat: 17.7355,
    lng: 83.3213,
  },
  8: {
    source_channel: 'citizen_web',
    reporter_name: 'Praveen Kumar',
    text_body: 'Blue arcing sparks visible in standing water near Maddilapalem 33kV feeder pole.',
    lat: 17.7354,
    lng: 83.3211,
  },
  9: {
    source_channel: 'helpline',
    reporter_name: 'Lakshmi Narayana',
    text_body: 'Emergency ward approach water rising near King George Hospital casualty gate.',
    lat: 17.7055,
    lng: 83.3045,
  },
  10: {
    source_channel: 'social_feed',
    reporter_name: '@beachroad_watch',
    text_body: 'Black chemical foam and toxic sewage spilling from Beach Road outfall drain.',
    lat: 17.7186,
    lng: 83.3261,
  },
  11: {
    source_channel: 'iot_sim',
    reporter_name: 'APPCB-NODE-08',
    text_body: 'Localized AQI spike and transformer smoke plume detected near MVP Colony school zone.',
    lat: 17.7446,
    lng: 83.3374,
  },
  12: {
    source_channel: 'citizen_web',
    reporter_name: 'Venkat Rao',
    text_body: 'RTC Complex underpass fully submerged under stormwater, arterial traffic backed up.',
    lat: 17.7263,
    lng: 83.3075,
  },
}

export function getSurgePreset(id: number): {
  source_channel: SurgePreset['source_channel']
  reporter_name: string
  text_body: string
  lat: number
  lng: number
  media_hash: string | null
  claimed_timestamp?: string
  actor_role: 'simulator'
} | null {
  if (!Number.isInteger(id) || id < 1 || id > 12) return null
  const p = PRESETS[id]
  if (!p) return null
  return {
    source_channel: p.source_channel,
    reporter_name: p.reporter_name,
    text_body: p.text_body,
    lat: p.lat,
    lng: p.lng,
    media_hash: p.media_hash ?? null,
    claimed_timestamp: p.staleAgeHours
      ? new Date(Date.now() - p.staleAgeHours * 3600 * 1000).toISOString()
      : undefined,
    actor_role: 'simulator',
  }
}
