-- STRATA Phase 2: Visakhapatnam Risk Zones, Response Units, Baseline Seed & Demo Reset RPC
-- Idempotent migration ready for Supabase SQL Editor or `supabase db push`

-- ---------------------------------------------------------------------------
-- 1. Seed 6 Visakhapatnam Risk Zones (aligned 1:1 with src/lib/geoData.ts)
-- ---------------------------------------------------------------------------

INSERT INTO public.risk_zones (id, name, zone_type, severity_weight, geojson, center_lat, center_lng)
VALUES
  (
    '10000000-0000-4000-8000-000000000001',
    'Jagadamba Low-Lying Flood Pocket',
    'flood_pocket',
    22,
    '{"type":"Feature","properties":{"name":"Jagadamba Low-Lying Flood Pocket","zone_type":"flood_pocket"},"geometry":{"type":"Polygon","coordinates":[[[83.2978,17.7151],[83.3044,17.7155],[83.3056,17.7104],[83.2986,17.7098],[83.2978,17.7151]]]}}'::jsonb,
    17.7126,
    83.3016
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'Beach Road Drainage Outfall Basin',
    'flood_pocket',
    24,
    '{"type":"Feature","properties":{"name":"Beach Road Drainage Outfall Basin","zone_type":"flood_pocket"},"geometry":{"type":"Polygon","coordinates":[[[83.3224,17.7212],[83.3292,17.722],[83.3298,17.7159],[83.323,17.7152],[83.3224,17.7212]]]}}'::jsonb,
    17.7185,
    83.3260
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    'Maddilapalem 33kV High-Voltage Corridor',
    'power_grid',
    28,
    '{"type":"Feature","properties":{"name":"Maddilapalem 33kV High-Voltage Corridor","zone_type":"power_grid"},"geometry":{"type":"Polygon","coordinates":[[[83.3168,17.7372],[83.3254,17.7376],[83.325,17.7332],[83.3164,17.7328],[83.3168,17.7372]]]}}'::jsonb,
    17.7351,
    83.3210
  ),
  (
    '10000000-0000-4000-8000-000000000004',
    'King George Hospital Critical Buffer',
    'hospital',
    30,
    '{"type":"Feature","properties":{"name":"King George Hospital Critical Buffer","zone_type":"hospital"},"geometry":{"type":"Polygon","coordinates":[[[83.3012,17.7082],[83.3081,17.7084],[83.3083,17.7031],[83.301,17.7029],[83.3012,17.7082]]]}}'::jsonb,
    17.7056,
    83.3046
  ),
  (
    '10000000-0000-4000-8000-000000000005',
    'MVP Colony Sector-4 School Zone',
    'school',
    20,
    '{"type":"Feature","properties":{"name":"MVP Colony Sector-4 School Zone","zone_type":"school"},"geometry":{"type":"Polygon","coordinates":[[[83.3341,17.7471],[83.3408,17.7473],[83.3411,17.742],[83.334,17.7418],[83.3341,17.7471]]]}}'::jsonb,
    17.7445,
    83.3375
  ),
  (
    '10000000-0000-4000-8000-000000000006',
    'RTC Complex Underpass Blocked Segment',
    'blocked_road',
    26,
    '{"type":"Feature","properties":{"name":"RTC Complex Underpass Blocked Segment","zone_type":"blocked_road"},"geometry":{"type":"Polygon","coordinates":[[[83.3044,17.7282],[83.3108,17.7283],[83.3106,17.7244],[83.3042,17.7243],[83.3044,17.7282]]]}}'::jsonb,
    17.7263,
    83.3075
  )
ON CONFLICT (name) DO UPDATE SET
  zone_type = EXCLUDED.zone_type,
  severity_weight = EXCLUDED.severity_weight,
  geojson = EXCLUDED.geojson,
  center_lat = EXCLUDED.center_lat,
  center_lng = EXCLUDED.center_lng;

-- ---------------------------------------------------------------------------
-- 2. Seed 6 Visakhapatnam Response Units
-- ---------------------------------------------------------------------------

INSERT INTO public.response_units (id, callsign, skills, status, lat, lng, active_incident_id)
VALUES
  ('20000000-0000-4000-8000-000000000001', 'GVMC-PUMP-04', ARRAY['waterlogging', 'dewatering'], 'available', 17.7138, 83.3032, NULL),
  ('20000000-0000-4000-8000-000000000002', 'APEPDCL-HV-02', ARRAY['electrical', 'compounded'], 'available', 17.7340, 83.3192, NULL),
  ('20000000-0000-4000-8000-000000000003', 'GVMC-SAN-07', ARRAY['toxic_drain', 'hazmat'], 'available', 17.7196, 83.3248, NULL),
  ('20000000-0000-4000-8000-000000000004', 'VIZAG-TRAF-11', ARRAY['road_block', 'clearance'], 'available', 17.7254, 83.3088, NULL),
  ('20000000-0000-4000-8000-000000000005', 'NDRF-RRT-01', ARRAY['waterlogging', 'electrical', 'compounded'], 'available', 17.7068, 83.3054, NULL),
  ('20000000-0000-4000-8000-000000000006', 'APPCB-ENV-03', ARRAY['heat_aqi', 'toxic_drain'], 'available', 17.7431, 83.3358, NULL)
ON CONFLICT (callsign) DO UPDATE SET
  skills = EXCLUDED.skills,
  status = 'available',
  lat = EXCLUDED.lat,
  lng = EXCLUDED.lng,
  active_incident_id = NULL;

-- ---------------------------------------------------------------------------
-- 3. Deterministic Demo Reset RPC (`reset_demo_state`)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.reset_demo_state()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inc_jagadamba uuid := '30000000-0000-4000-8000-000000000001';
  inc_beach     uuid := '30000000-0000-4000-8000-000000000002';
  inc_mvp       uuid := '30000000-0000-4000-8000-000000000003';
  inc_rtc       uuid := '30000000-0000-4000-8000-000000000004';
BEGIN
  -- Clear active assignments before wiping runtime tables
  UPDATE public.response_units
  SET status = 'available', active_incident_id = NULL;

  DELETE FROM public.dispatches;
  DELETE FROM public.activity_logs;
  DELETE FROM public.raw_reports;
  DELETE FROM public.incidents;

  -- Baseline Incidents (4 realistic Vizag clusters; compounded Maddilapalem alert reserved for live demo)
  INSERT INTO public.incidents (
    id, title, hazard_type, status, lat, lng, ward_name,
    priority_score, confidence_score, report_count, is_compounded,
    linked_incident_ids, score_breakdown, ai_summary, created_at, updated_at
  )
  VALUES
    (
      inc_jagadamba,
      'Jagadamba Junction Severe Waterlogging Cluster',
      'waterlogging',
      'open',
      17.7128,
      83.3019,
      'Jagadamba · Ward 32',
      84,
      91,
      4,
      false,
      '{}',
      '[
        {"label":"Base Hazard: Urban Waterlogging","points":35,"type":"hazard"},
        {"label":"Zone Overlap: Jagadamba Flood Pocket","points":22,"type":"proximity"},
        {"label":"Corroboration: 4 Verified Signals","points":17,"type":"trust"},
        {"label":"KGH Ambulance Corridor Proximity (<800m)","points":10,"type":"proximity"}
      ]'::jsonb,
      'Knee-deep stormwater pooling at Jagadamba Junction corroborated across 4 independent signals inside the low-lying flood pocket, slowing King George Hospital feeder traffic.',
      now() - interval '28 minutes',
      now() - interval '6 minutes'
    ),
    (
      inc_beach,
      'Beach Road Outfall Toxic Drain Overflow',
      'toxic_drain',
      'open',
      17.7186,
      83.3258,
      'Beach Road · Ward 18',
      62,
      78,
      2,
      false,
      '{}',
      '[
        {"label":"Base Hazard: Toxic Drain Overflow","points":28,"type":"hazard"},
        {"label":"Zone Overlap: Beach Road Outfall Basin","points":24,"type":"proximity"},
        {"label":"Corroboration: 2 Active Signals","points":10,"type":"trust"},
        {"label":"Quarantined: 1 Stale Recycled Media Excluded","points":0,"type":"penalty"}
      ]'::jsonb,
      'Untreated storm-drain backflow near RK Beach outfall basin confirmed by 2 active reports. One duplicate social media post was quarantined as stale archival footage.',
      now() - interval '44 minutes',
      now() - interval '14 minutes'
    ),
    (
      inc_mvp,
      'MVP Sector-4 Localized Heat & AQI Spike',
      'heat_aqi',
      'open',
      17.7443,
      83.3372,
      'MVP Colony · Ward 8',
      39,
      74,
      2,
      false,
      '{}',
      '[
        {"label":"Base Hazard: Localized Heat / AQI Spike","points":15,"type":"hazard"},
        {"label":"Zone Overlap: MVP Sector-4 School Zone","points":20,"type":"proximity"},
        {"label":"Corroboration: 2 Sensor & Citizen Signals","points":4,"type":"trust"}
      ]'::jsonb,
      'Elevated PM2.5 particulate plume (AQI 248) and localized heat pocket adjacent to MVP Sector-4 school campus; advisory monitoring active.',
      now() - interval '55 minutes',
      now() - interval '21 minutes'
    ),
    (
      inc_rtc,
      'RTC Complex Underpass Fallen Tree & Blockage',
      'road_block',
      'open',
      17.7263,
      83.3076,
      'Dwaraka Nagar · Ward 24',
      68,
      86,
      2,
      false,
      '{}',
      '[
        {"label":"Base Hazard: Arterial Road Blockage","points":30,"type":"hazard"},
        {"label":"Zone Overlap: RTC Underpass Blocked Segment","points":26,"type":"proximity"},
        {"label":"Corroboration: 2 Verified Commuter Signals","points":12,"type":"trust"}
      ]'::jsonb,
      'Uprooted avenue tree obstructing two lanes of the RTC Complex underpass ramp, rerouting city bus feeder corridors.',
      now() - interval '19 minutes',
      now() - interval '4 minutes'
    );

  -- Linked Raw Reports (including 1 quarantined flagged_stale signal)
  INSERT INTO public.raw_reports (
    id, incident_id, source_channel, reporter_name, text_body,
    media_url, media_hash, lat, lng, trust_status, trust_reason, trust_weight, created_at
  )
  VALUES
    (
      '40000000-0000-4000-8000-000000000001',
      inc_jagadamba,
      'citizen_web',
      'Srinivas Rao',
      'Water crossed footpath near Jagadamba theatre signal, two-wheelers stalling in left lane.',
      NULL,
      'sha256:jaga-91a2c4',
      17.7128,
      83.3019,
      'verified',
      'Fresh browser geolocation within 65m of Jagadamba Flood Pocket',
      1.0,
      now() - interval '28 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000002',
      inc_jagadamba,
      'helpline',
      'K. Venkata Ramana',
      '108 ambulance feeder slowed near Jagadamba cross due to knee-deep drain backup.',
      NULL,
      NULL,
      17.7121,
      83.3025,
      'corroborated',
      'Matches active waterlogging cluster within 120m radius',
      0.9,
      now() - interval '22 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000003',
      inc_jagadamba,
      'social_feed',
      'Ananya Devi',
      'Storm drain grating completely submerged opposite Chitralaya Mall entrance.',
      NULL,
      'sha256:jaga-31f8b0',
      17.7133,
      83.3014,
      'corroborated',
      'Cross-verified against ward telemetry and citizen report',
      0.85,
      now() - interval '15 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000004',
      inc_jagadamba,
      'iot_sim',
      'GVMC Ward-32 Gauge',
      'Ultrasonic sump sensor reading 42 cm surface inundation (+18 cm/hr rise).',
      NULL,
      NULL,
      17.7126,
      83.3016,
      'verified',
      'Signed municipal gauge node GVMC-W32-09',
      1.0,
      now() - interval '6 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000005',
      inc_beach,
      'citizen_web',
      'Padma Latha',
      'Foul chemical foam and black drain overflow spilling onto Beach Road service lane.',
      NULL,
      'sha256:bch-44e9d1',
      17.7186,
      83.3258,
      'verified',
      'Geotagged field capture inside Beach Road Outfall Basin',
      1.0,
      now() - interval '44 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000006',
      inc_beach,
      'helpline',
      'Coastal Patrol Watch',
      'Strong hydrogen sulfide odor reported near outfall culvert #4 opposite Aquarium.',
      NULL,
      NULL,
      17.7182,
      83.3263,
      'corroborated',
      'Corroborated by municipal helpline dispatch log',
      0.9,
      now() - interval '29 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000007',
      inc_beach,
      'social_feed',
      'Ramesh Naidu (Repost)',
      'URGENT: Entire RK Beach road washed out! Share immediately!!',
      NULL,
      'sha256:archive-2024-cyclone-88a1',
      17.7190,
      83.3252,
      'flagged_stale',
      'Quarantined: Media hash matches archived 2024 storm clip; excluded from priority weight',
      0.0,
      now() - interval '14 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000008',
      inc_mvp,
      'iot_sim',
      'APPCB Mobile Node MVP-04',
      'PM2.5 sustained at 198 ug/m3, localized surface heat index 41.2 C near Sector-4.',
      NULL,
      NULL,
      17.7445,
      83.3375,
      'verified',
      'Calibrated APPCB micro-station telemetry',
      1.0,
      now() - interval '55 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000009',
      inc_mvp,
      'citizen_web',
      'Dr. Madhavi Latha',
      'Thick smoke haze drifting across MVP Sector-4 school playground from nearby waste burn.',
      NULL,
      'sha256:mvp-77c210',
      17.7441,
      83.3369,
      'corroborated',
      'Matches APPCB Sector-4 sensor spike',
      0.9,
      now() - interval '21 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000010',
      inc_rtc,
      'citizen_web',
      'Karthik Varma',
      'Large Gulmohar branch collapsed at RTC Complex underpass entry blocking inbound lane.',
      NULL,
      'sha256:rtc-19b77e',
      17.7263,
      83.3076,
      'verified',
      'Geolocation verified inside RTC Underpass Blocked Segment',
      1.0,
      now() - interval '19 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000011',
      inc_rtc,
      'helpline',
      'APSRTC Control Desk',
      'City buses backed up 400m on Dwaraka Nagar approach due to fallen tree limb.',
      NULL,
      NULL,
      17.7260,
      83.3081,
      'corroborated',
      'Confirmed by APSRTC route supervisor',
      0.95,
      now() - interval '4 minutes'
    );

  -- Baseline Audit Logs
  INSERT INTO public.activity_logs (id, incident_id, actor_role, action, details, created_at)
  VALUES
    (
      '50000000-0000-4000-8000-000000000001',
      inc_jagadamba,
      'ai_triage',
      'CLUSTER_CORROBORATED',
      '{"priority_score":84,"matched_zone":"Jagadamba Low-Lying Flood Pocket","signals":4}'::jsonb,
      now() - interval '6 minutes'
    ),
    (
      '50000000-0000-4000-8000-000000000002',
      inc_beach,
      'ai_triage',
      'STALE_MEDIA_QUARANTINED',
      '{"trust_status":"flagged_stale","media_hash":"sha256:archive-2024-cyclone-88a1","weight_applied":0}'::jsonb,
      now() - interval '14 minutes'
    ),
    (
      '50000000-0000-4000-8000-000000000003',
      inc_mvp,
      'ai_triage',
      'SCHOOL_ZONE_ADVISORY_SCORED',
      '{"priority_score":39,"matched_zone":"MVP Colony Sector-4 School Zone"}'::jsonb,
      now() - interval '21 minutes'
    ),
    (
      '50000000-0000-4000-8000-000000000004',
      inc_rtc,
      'ai_triage',
      'ARTERIAL_BLOCKAGE_TRIAGED',
      '{"priority_score":68,"matched_zone":"RTC Complex Underpass Blocked Segment"}'::jsonb,
      now() - interval '4 minutes'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.reset_demo_state() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_demo_state() TO anon, authenticated;

-- Populate initial baseline rows cleanly
SELECT public.reset_demo_state();
