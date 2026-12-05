import type { IngestSignalPayload } from '@/lib/supabase'

export interface SurgeEvent {
  id: string
  simMinute: number
  label: string
  staleAgeHours?: number
  payload: IngestSignalPayload
}

export function getSimulatedTimestamp(simMinute: number): string {
  const clamped = Math.max(0, Math.min(99, Math.round(simMinute)))
  return `T+${String(clamped).padStart(2, '0')}m`
}

export const SURGE_EVENTS: SurgeEvent[] = [
  {
    id: 'surge-01',
    simMinute: 1,
    label: 'Maddilapalem Bus Depot Flash Flooding',
    payload: {
      source_channel: 'citizen_web',
      reporter_name: 'Ramesh Naidu',
      text_body: 'Knee-deep flash waterlogging starting near Maddilapalem bus depot, buses slowing down.',
      lat: 17.735,
      lng: 83.3208,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-02',
    simMinute: 2,
    label: 'Maddilapalem Drain Overflow Corroboration',
    payload: {
      source_channel: 'social_feed',
      reporter_name: '@vizag_updates',
      text_body: 'Stalled autos and overflowing storm drain blocking Maddilapalem junction lanes.',
      lat: 17.7353,
      lng: 83.3212,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-03',
    simMinute: 4,
    label: 'Recycled 2023 Media Quarantine Trap',
    staleAgeHours: 18,
    payload: {
      source_channel: 'social_feed',
      reporter_name: 'ForwardMsg_99',
      text_body: 'Forwarded flood video claiming Maddilapalem highway completely submerged.',
      media_hash: 'stale-vizag-2023-flood-hash',
      lat: 17.7349,
      lng: 83.3209,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-04',
    simMinute: 5,
    label: 'GVMC IoT Sump Gauge M-14 Spike',
    payload: {
      source_channel: 'iot_sim',
      reporter_name: 'GVMC-SENS-M14',
      text_body: 'Drainage ultrasonic sensor alert: water level crossed 0.95m rising rapidly at Maddilapalem.',
      lat: 17.7352,
      lng: 83.321,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-05',
    simMinute: 6,
    label: 'KGH Ambulance Entry Flooding',
    payload: {
      source_channel: 'citizen_web',
      reporter_name: 'Dr. Kavitha S.',
      text_body: 'Ambulance entry lane flooding rapidly near King George Hospital main gate.',
      lat: 17.7058,
      lng: 83.3048,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-06',
    simMinute: 8,
    label: 'GPS Mismatch Rumor Quarantine Trap',
    payload: {
      source_channel: 'social_feed',
      reporter_name: 'Anonymous_X',
      text_body: 'Massive flood inside MVP Colony Sector-4 right now, waist-deep water!',
      lat: 17.7126,
      lng: 83.3016,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-07',
    simMinute: 9,
    label: 'Maddilapalem 33kV Live Wire Collision',
    payload: {
      source_channel: 'helpline',
      reporter_name: 'Suresh Babu',
      text_body: 'Heavy tree branch snapped sparking 33kV power line onto wet flooded road near Maddilapalem substation.',
      lat: 17.7355,
      lng: 83.3213,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-08',
    simMinute: 10,
    label: '33kV Feeder Arcing Corroboration',
    payload: {
      source_channel: 'citizen_web',
      reporter_name: 'Praveen Kumar',
      text_body: 'Blue arcing sparks visible in standing water near Maddilapalem 33kV feeder pole.',
      lat: 17.7354,
      lng: 83.3211,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-09',
    simMinute: 11,
    label: 'KGH Emergency Ward Approach Rising',
    payload: {
      source_channel: 'helpline',
      reporter_name: 'Lakshmi Narayana',
      text_body: 'Emergency ward approach water rising near King George Hospital casualty gate.',
      lat: 17.7055,
      lng: 83.3045,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-10',
    simMinute: 12,
    label: 'Beach Road Outfall Chemical Foam',
    payload: {
      source_channel: 'social_feed',
      reporter_name: '@beachroad_watch',
      text_body: 'Black chemical foam and toxic sewage spilling from Beach Road outfall drain.',
      lat: 17.7186,
      lng: 83.3261,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-11',
    simMinute: 14,
    label: 'MVP School Zone AQI & Smoke Spike',
    payload: {
      source_channel: 'iot_sim',
      reporter_name: 'APPCB-NODE-08',
      text_body: 'Localized AQI spike and transformer smoke plume detected near MVP Colony school zone.',
      lat: 17.7446,
      lng: 83.3374,
      actor_role: 'simulator',
    },
  },
  {
    id: 'surge-12',
    simMinute: 15,
    label: 'RTC Complex Underpass Submergence',
    payload: {
      source_channel: 'citizen_web',
      reporter_name: 'Venkat Rao',
      text_body: 'RTC Complex underpass fully submerged under stormwater, arterial traffic backed up.',
      lat: 17.7263,
      lng: 83.3075,
      actor_role: 'simulator',
    },
  },
]
