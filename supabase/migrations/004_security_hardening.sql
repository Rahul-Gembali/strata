-- STRATA Phase S1: Database RLS Hardening, Server-Side Geo-Lock & Closure Proof Triggers,
-- Storage Bucket Constraints, Demo Reset Cooldown, and Audit Trail Immutability.
-- Idempotent migration ready for Supabase SQL Editor or `supabase db push`.

-- ---------------------------------------------------------------------------
-- 1. Make `activity_logs` Append-Only for anon/authenticated
-- ---------------------------------------------------------------------------

REVOKE UPDATE, DELETE ON public.activity_logs FROM anon, authenticated;

DROP POLICY IF EXISTS activity_logs_demo_update ON public.activity_logs;
DROP POLICY IF EXISTS activity_logs_demo_insert ON public.activity_logs;

CREATE POLICY activity_logs_demo_insert ON public.activity_logs
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    actor_role IN ('commander', 'responder')
    AND length(trim(action)) > 0
  );

-- ---------------------------------------------------------------------------
-- 2. Lock `response_units` Against Callsign / HTML Injection
-- ---------------------------------------------------------------------------

REVOKE INSERT, UPDATE, DELETE ON public.response_units FROM anon, authenticated;
GRANT UPDATE (status, active_incident_id) ON public.response_units TO anon, authenticated;

DROP POLICY IF EXISTS response_units_demo_insert ON public.response_units;
DROP POLICY IF EXISTS response_units_demo_update ON public.response_units;

CREATE POLICY response_units_demo_update ON public.response_units
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (status IN ('available', 'en_route', 'on_scene'));

-- ---------------------------------------------------------------------------
-- 3. Server-Side Geo-Lock (<= 150m) & Before/After Closure Proof Triggers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.haversine_meters(
  lat1 double precision,
  lng1 double precision,
  lat2 double precision,
  lng2 double precision
)
RETURNS double precision
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 6371000.0 * 2.0 * asin(
    least(
      1.0,
      sqrt(
        power(sin(radians(lat2 - lat1) / 2.0), 2) +
        cos(radians(lat1)) * cos(radians(lat2)) *
        power(sin(radians(lng2 - lng1) / 2.0), 2)
      )
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.enforce_dispatch_closure_gate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_inc_lat double precision;
  v_inc_lng double precision;
  v_before_lat double precision;
  v_before_lng double precision;
  v_after_lat double precision;
  v_after_lng double precision;
  v_dist_before double precision;
  v_dist_after double precision;
BEGIN
  IF NEW.status = 'verified_closed' THEN
    IF length(trim(coalesce(NEW.before_proof_url, ''))) = 0
       OR NOT (NEW.before_proof_url LIKE 'https://%' OR NEW.before_proof_url LIKE 'data:image/%') THEN
      RAISE EXCEPTION 'Paper Closure Blocked: valid before_proof_url (https:// or data:image/) required'
        USING ERRCODE = 'check_violation';
    END IF;

    IF length(trim(coalesce(NEW.after_proof_url, ''))) = 0
       OR NOT (NEW.after_proof_url LIKE 'https://%' OR NEW.after_proof_url LIKE 'data:image/%') THEN
      RAISE EXCEPTION 'Paper Closure Blocked: valid after_proof_url (https:// or data:image/) required'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.before_proof_meta IS NULL
       OR jsonb_typeof(NEW.before_proof_meta) <> 'object'
       OR jsonb_typeof(NEW.before_proof_meta->'lat') <> 'number'
       OR jsonb_typeof(NEW.before_proof_meta->'lng') <> 'number' THEN
      RAISE EXCEPTION 'Paper Closure Blocked: before_proof_meta must contain numeric lat and lng'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.after_proof_meta IS NULL
       OR jsonb_typeof(NEW.after_proof_meta) <> 'object'
       OR jsonb_typeof(NEW.after_proof_meta->'lat') <> 'number'
       OR jsonb_typeof(NEW.after_proof_meta->'lng') <> 'number' THEN
      RAISE EXCEPTION 'Paper Closure Blocked: after_proof_meta must contain numeric lat and lng'
        USING ERRCODE = 'check_violation';
    END IF;

    IF length(trim(coalesce(NEW.client_sync_id, ''))) = 0 THEN
      RAISE EXCEPTION 'Paper Closure Blocked: non-empty client_sync_id required'
        USING ERRCODE = 'check_violation';
    END IF;

    SELECT lat, lng INTO v_inc_lat, v_inc_lng
    FROM public.incidents
    WHERE id = NEW.incident_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Paper Closure Blocked: parent incident not found'
        USING ERRCODE = 'check_violation';
    END IF;

    v_before_lat := (NEW.before_proof_meta->>'lat')::double precision;
    v_before_lng := (NEW.before_proof_meta->>'lng')::double precision;
    v_after_lat := (NEW.after_proof_meta->>'lat')::double precision;
    v_after_lng := (NEW.after_proof_meta->>'lng')::double precision;

    v_dist_before := public.haversine_meters(v_before_lat, v_before_lng, v_inc_lat, v_inc_lng);
    v_dist_after := public.haversine_meters(v_after_lat, v_after_lng, v_inc_lat, v_inc_lng);

    IF v_dist_before > 150.0 OR v_dist_after > 150.0 THEN
      RAISE EXCEPTION 'Server Geo-Lock Rejected: closure proof exceeds 150m from incident site'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dispatches_closure_gate ON public.dispatches;
CREATE TRIGGER trg_dispatches_closure_gate
  BEFORE INSERT OR UPDATE ON public.dispatches
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_dispatch_closure_gate();

CREATE OR REPLACE FUNCTION public.enforce_incident_resolution_gate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'resolved' AND OLD.status IS DISTINCT FROM 'resolved' THEN
    IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.dispatches d
        WHERE d.incident_id = NEW.id
          AND d.status = 'verified_closed'
      ) THEN
        RAISE EXCEPTION 'Paper Closure Blocked: verified ground-proof dispatch required before resolving incident'
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_incidents_resolution_gate ON public.incidents;
CREATE TRIGGER trg_incidents_resolution_gate
  BEFORE UPDATE ON public.incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_incident_resolution_gate();

-- Dispatches INSERT restricted to status = 'assigned' (prevents direct verified_closed inserts)
DROP POLICY IF EXISTS dispatches_demo_insert ON public.dispatches;
CREATE POLICY dispatches_demo_insert ON public.dispatches
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'assigned' AND length(trim(client_sync_id)) > 0);

-- ---------------------------------------------------------------------------
-- 4. Harden `reset_demo_state()` With 15-Second Cooldown Guard
-- ---------------------------------------------------------------------------
-- Hackathon Demo Posture: `reset_demo_state()` remains executable by `anon` so
-- judges and presenters can use the 1-click "Reset Demo" button in Demo Mode.
-- For production cutover, revoke anonymous execution with:
--   REVOKE EXECUTE ON FUNCTION public.reset_demo_state() FROM anon;

CREATE TABLE IF NOT EXISTS public.demo_control_state (
  key text PRIMARY KEY,
  last_reset_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.demo_control_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.demo_control_state FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.reset_demo_state()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_last_reset timestamptz;
  inc_jagadamba uuid := '30000000-0000-4000-8000-000000000001';
  inc_beach     uuid := '30000000-0000-4000-8000-000000000002';
  inc_mvp       uuid := '30000000-0000-4000-8000-000000000003';
  inc_rtc       uuid := '30000000-0000-4000-8000-000000000004';
BEGIN
  SELECT last_reset_at INTO v_last_reset
  FROM public.demo_control_state
  WHERE key = 'global'
  FOR UPDATE;

  IF v_last_reset IS NOT NULL AND now() - v_last_reset < interval '15 seconds' THEN
    RAISE EXCEPTION 'Demo reset cooldown active — please wait a few seconds';
  END IF;

  INSERT INTO public.demo_control_state (key, last_reset_at)
  VALUES ('global', now())
  ON CONFLICT (key) DO UPDATE SET last_reset_at = now();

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

  INSERT INTO public.raw_reports (
    id, incident_id, source_channel, reporter_name, text_body,
    media_url, media_hash, lat, lng, trust_status, trust_reason, trust_weight, created_at
  )
  VALUES
    (
      '40000000-0000-4000-8000-000000000001', inc_jagadamba, 'citizen_web', 'Srinivas Rao',
      'Water crossed footpath near Jagadamba theatre signal, two-wheelers stalling in left lane.',
      NULL, 'sha256:jaga-91a2c4', 17.7128, 83.3019, 'verified',
      'Fresh browser geolocation within 65m of Jagadamba Flood Pocket', 1.0, now() - interval '28 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000002', inc_jagadamba, 'helpline', 'K. Venkata Ramana',
      '108 ambulance feeder slowed near Jagadamba cross due to knee-deep drain backup.',
      NULL, NULL, 17.7121, 83.3025, 'corroborated',
      'Matches active waterlogging cluster within 120m radius', 0.9, now() - interval '22 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000003', inc_jagadamba, 'social_feed', 'Ananya Devi',
      'Storm drain grating completely submerged opposite Chitralaya Mall entrance.',
      NULL, 'sha256:jaga-31f8b0', 17.7133, 83.3014, 'corroborated',
      'Cross-verified against ward telemetry and citizen report', 0.85, now() - interval '15 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000004', inc_jagadamba, 'iot_sim', 'GVMC Ward-32 Gauge',
      'Ultrasonic sump sensor reading 42 cm surface inundation (+18 cm/hr rise).',
      NULL, NULL, 17.7126, 83.3016, 'verified',
      'Signed municipal gauge node GVMC-W32-09', 1.0, now() - interval '6 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000005', inc_beach, 'citizen_web', 'Padma Latha',
      'Foul chemical foam and black drain overflow spilling onto Beach Road service lane.',
      NULL, 'sha256:bch-44e9d1', 17.7186, 83.3258, 'verified',
      'Geotagged field capture inside Beach Road Outfall Basin', 1.0, now() - interval '44 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000006', inc_beach, 'helpline', 'Coastal Patrol Watch',
      'Strong hydrogen sulfide odor reported near outfall culvert #4 opposite Aquarium.',
      NULL, NULL, 17.7182, 83.3263, 'corroborated',
      'Corroborated by municipal helpline dispatch log', 0.9, now() - interval '29 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000007', inc_beach, 'social_feed', 'Ramesh Naidu (Repost)',
      'URGENT: Entire RK Beach road washed out! Share immediately!!',
      NULL, 'sha256:archive-2024-cyclone-88a1', 17.7190, 83.3252, 'flagged_stale',
      'Quarantined: Media hash matches archived 2024 storm clip; excluded from priority weight', 0.0, now() - interval '14 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000008', inc_mvp, 'iot_sim', 'APPCB Mobile Node MVP-04',
      'PM2.5 sustained at 198 ug/m3, localized surface heat index 41.2 C near Sector-4.',
      NULL, NULL, 17.7445, 83.3375, 'verified',
      'Calibrated APPCB micro-station telemetry', 1.0, now() - interval '55 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000009', inc_mvp, 'citizen_web', 'Dr. Madhavi Latha',
      'Thick smoke haze drifting across MVP Sector-4 school playground from nearby waste burn.',
      NULL, 'sha256:mvp-77c210', 17.7441, 83.3369, 'corroborated',
      'Matches APPCB Sector-4 sensor spike', 0.9, now() - interval '21 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000010', inc_rtc, 'citizen_web', 'Karthik Varma',
      'Large Gulmohar branch collapsed at RTC Complex underpass entry blocking inbound lane.',
      NULL, 'sha256:rtc-19b77e', 17.7263, 83.3076, 'verified',
      'Geolocation verified inside RTC Underpass Blocked Segment', 1.0, now() - interval '19 minutes'
    ),
    (
      '40000000-0000-4000-8000-000000000011', inc_rtc, 'helpline', 'APSRTC Control Desk',
      'City buses backed up 400m on Dwaraka Nagar approach due to fallen tree limb.',
      NULL, NULL, 17.7260, 83.3081, 'corroborated',
      'Confirmed by APSRTC route supervisor', 0.95, now() - interval '4 minutes'
    );

  INSERT INTO public.activity_logs (id, incident_id, actor_role, action, details, created_at)
  VALUES
    (
      '50000000-0000-4000-8000-000000000001', inc_jagadamba, 'ai_triage', 'CLUSTER_CORROBORATED',
      '{"priority_score":84,"matched_zone":"Jagadamba Low-Lying Flood Pocket","signals":4}'::jsonb, now() - interval '6 minutes'
    ),
    (
      '50000000-0000-4000-8000-000000000002', inc_beach, 'ai_triage', 'STALE_MEDIA_QUARANTINED',
      '{"trust_status":"flagged_stale","media_hash":"sha256:archive-2024-cyclone-88a1","weight_applied":0}'::jsonb, now() - interval '14 minutes'
    ),
    (
      '50000000-0000-4000-8000-000000000003', inc_mvp, 'ai_triage', 'SCHOOL_ZONE_ADVISORY_SCORED',
      '{"priority_score":39,"matched_zone":"MVP Colony Sector-4 School Zone"}'::jsonb, now() - interval '21 minutes'
    ),
    (
      '50000000-0000-4000-8000-000000000004', inc_rtc, 'ai_triage', 'ARTERIAL_BLOCKAGE_TRIAGED',
      '{"priority_score":68,"matched_zone":"RTC Complex Underpass Blocked Segment"}'::jsonb, now() - interval '4 minutes'
    );
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Restrict `hazard-proofs` Storage Bucket MIME, Size & Key Paths
-- ---------------------------------------------------------------------------

UPDATE storage.buckets
SET
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id = 'hazard-proofs';

DROP POLICY IF EXISTS hazard_proofs_demo_insert ON storage.objects;
CREATE POLICY hazard_proofs_demo_insert ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'hazard-proofs'
    AND (name LIKE 'citizen/%' OR name LIKE 'closures/%')
    AND name NOT LIKE '%..%'
    AND (
      lower(name) LIKE '%.jpg'
      OR lower(name) LIKE '%.jpeg'
      OR lower(name) LIKE '%.png'
      OR lower(name) LIKE '%.webp'
    )
  );

-- ---------------------------------------------------------------------------
-- 6. Coupled Trust Override RLS, Parent Recalculation & String Bounds
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS raw_reports_demo_trust_override ON public.raw_reports;
CREATE POLICY raw_reports_demo_trust_override ON public.raw_reports
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (
    (trust_status = 'verified' AND trust_weight = 1.0)
    OR (trust_status = 'flagged_stale' AND trust_weight = 0.1)
  );

CREATE OR REPLACE FUNCTION public.recalc_incident_on_trust_override()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_trusted_count integer;
  v_flagged_count integer;
  v_has_sensor boolean;
  v_confidence integer;
BEGIN
  IF NEW.incident_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT
    count(*) FILTER (WHERE trust_status NOT LIKE 'flagged_%'),
    count(*) FILTER (WHERE trust_status LIKE 'flagged_%'),
    coalesce(bool_or(source_channel = 'iot_sim' AND trust_status NOT LIKE 'flagged_%'), false)
  INTO v_trusted_count, v_flagged_count, v_has_sensor
  FROM public.raw_reports
  WHERE incident_id = NEW.incident_id;

  v_confidence := least(
    99,
    greatest(
      5,
      45 + v_trusted_count * 14 + CASE WHEN v_has_sensor THEN 20 ELSE 0 END - v_flagged_count * 15
    )
  );

  UPDATE public.incidents
  SET
    report_count = greatest(0, v_trusted_count),
    confidence_score = v_confidence,
    updated_at = now()
  WHERE id = NEW.incident_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_raw_reports_trust_recalc ON public.raw_reports;
CREATE TRIGGER trg_raw_reports_trust_recalc
  AFTER UPDATE OF trust_status, trust_weight ON public.raw_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.recalc_incident_on_trust_override();

-- Idempotent CHECK length constraints on raw_reports
ALTER TABLE public.raw_reports DROP CONSTRAINT IF EXISTS chk_raw_reports_text_len;
ALTER TABLE public.raw_reports
  ADD CONSTRAINT chk_raw_reports_text_len CHECK (length(text_body) <= 2000) NOT VALID;
ALTER TABLE public.raw_reports VALIDATE CONSTRAINT chk_raw_reports_text_len;

ALTER TABLE public.raw_reports DROP CONSTRAINT IF EXISTS chk_raw_reports_reporter_len;
ALTER TABLE public.raw_reports
  ADD CONSTRAINT chk_raw_reports_reporter_len CHECK (length(reporter_name) <= 100) NOT VALID;
ALTER TABLE public.raw_reports VALIDATE CONSTRAINT chk_raw_reports_reporter_len;

ALTER TABLE public.raw_reports DROP CONSTRAINT IF EXISTS chk_raw_reports_media_url_len;
ALTER TABLE public.raw_reports
  ADD CONSTRAINT chk_raw_reports_media_url_len CHECK (media_url IS NULL OR length(media_url) <= 2048) NOT VALID;
ALTER TABLE public.raw_reports VALIDATE CONSTRAINT chk_raw_reports_media_url_len;

ALTER TABLE public.raw_reports DROP CONSTRAINT IF EXISTS chk_raw_reports_media_hash_len;
ALTER TABLE public.raw_reports
  ADD CONSTRAINT chk_raw_reports_media_hash_len CHECK (media_hash IS NULL OR length(media_hash) <= 128) NOT VALID;
ALTER TABLE public.raw_reports VALIDATE CONSTRAINT chk_raw_reports_media_hash_len;

-- Partial unique index preventing duplicate active compounded alerts for the same linked pair
CREATE UNIQUE INDEX IF NOT EXISTS idx_incidents_active_compounded_pair
  ON public.incidents (linked_incident_ids)
  WHERE is_compounded = true AND status <> 'resolved';
