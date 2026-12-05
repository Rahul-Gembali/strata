-- STRATA Phase 2: Core Schema, Least-Privilege RLS, Realtime & Storage Bucket
-- Idempotent migration ready for Supabase SQL Editor or `supabase db push`

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.risk_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  zone_type text NOT NULL CHECK (zone_type IN ('flood_pocket', 'power_grid', 'hospital', 'school', 'blocked_road')),
  severity_weight integer NOT NULL DEFAULT 10,
  geojson jsonb NOT NULL,
  center_lat double precision NOT NULL,
  center_lng double precision NOT NULL
);

CREATE TABLE IF NOT EXISTS public.incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  hazard_type text NOT NULL CHECK (hazard_type IN ('waterlogging', 'electrical', 'toxic_drain', 'heat_aqi', 'road_block', 'compounded')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dispatched', 'in_progress', 'resolved')),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  ward_name text NOT NULL,
  priority_score integer NOT NULL DEFAULT 0 CHECK (priority_score >= 0 AND priority_score <= 100),
  confidence_score integer NOT NULL DEFAULT 0 CHECK (confidence_score >= 0 AND confidence_score <= 100),
  report_count integer NOT NULL DEFAULT 1 CHECK (report_count >= 0),
  is_compounded boolean NOT NULL DEFAULT false,
  linked_incident_ids uuid[] NOT NULL DEFAULT '{}',
  score_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.raw_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid REFERENCES public.incidents(id) ON DELETE SET NULL,
  source_channel text NOT NULL CHECK (source_channel IN ('citizen_web', 'social_feed', 'iot_sim', 'helpline')),
  reporter_name text NOT NULL,
  text_body text NOT NULL,
  media_url text,
  media_hash text,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  trust_status text NOT NULL CHECK (trust_status IN ('verified', 'corroborated', 'flagged_stale', 'flagged_mismatch', 'flagged_burst')),
  trust_reason text,
  trust_weight double precision NOT NULL DEFAULT 1.0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.response_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  callsign text NOT NULL UNIQUE,
  skills text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'en_route', 'on_scene')),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  active_incident_id uuid REFERENCES public.incidents(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.response_units(id) ON DELETE CASCADE,
  route_warning text,
  before_proof_url text,
  before_proof_meta jsonb,
  after_proof_url text,
  after_proof_meta jsonb,
  client_sync_id text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'arrived', 'verified_closed')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid REFERENCES public.incidents(id) ON DELETE SET NULL,
  actor_role text NOT NULL CHECK (actor_role IN ('ai_triage', 'commander', 'responder', 'simulator')),
  action text NOT NULL CHECK (length(trim(action)) > 0),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 2. Indexes & updated_at Triggers
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_incidents_status_priority
  ON public.incidents (status, priority_score DESC);

CREATE INDEX IF NOT EXISTS idx_raw_reports_incident_hash
  ON public.raw_reports (incident_id, media_hash);

CREATE INDEX IF NOT EXISTS idx_dispatches_incident_unit
  ON public.dispatches (incident_id, unit_id);

CREATE INDEX IF NOT EXISTS idx_activity_logs_incident_created
  ON public.activity_logs (incident_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_incidents_updated_at ON public.incidents;
CREATE TRIGGER trg_incidents_updated_at
  BEFORE UPDATE ON public.incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_dispatches_updated_at ON public.dispatches;
CREATE TRIGGER trg_dispatches_updated_at
  BEFORE UPDATE ON public.dispatches
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Row Level Security (Least-Privilege Hackathon Demo Policies)
-- ---------------------------------------------------------------------------

ALTER TABLE public.risk_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.response_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Restrict incident direct updates from anon/authenticated to status & updated_at only
REVOKE INSERT, UPDATE, DELETE ON public.risk_zones FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.raw_reports FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.incidents FROM anon, authenticated;
GRANT UPDATE (status, updated_at) ON public.incidents TO anon, authenticated;
REVOKE DELETE ON public.response_units FROM anon, authenticated;
REVOKE DELETE ON public.dispatches FROM anon, authenticated;
REVOKE DELETE ON public.activity_logs FROM anon, authenticated;

-- SELECT allowed across all 6 tables for live Command/Field views & Realtime
DROP POLICY IF EXISTS risk_zones_select_all ON public.risk_zones;
CREATE POLICY risk_zones_select_all ON public.risk_zones
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS incidents_select_all ON public.incidents;
CREATE POLICY incidents_select_all ON public.incidents
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS raw_reports_select_all ON public.raw_reports;
CREATE POLICY raw_reports_select_all ON public.raw_reports
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS response_units_select_all ON public.response_units;
CREATE POLICY response_units_select_all ON public.response_units
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS dispatches_select_all ON public.dispatches;
CREATE POLICY dispatches_select_all ON public.dispatches
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS activity_logs_select_all ON public.activity_logs;
CREATE POLICY activity_logs_select_all ON public.activity_logs
  FOR SELECT TO anon, authenticated USING (true);

-- Incidents: scoped status transition update for Demo Role Switcher
DROP POLICY IF EXISTS incidents_demo_status_update ON public.incidents;
CREATE POLICY incidents_demo_status_update ON public.incidents
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (status IN ('open', 'dispatched', 'in_progress', 'resolved'));

-- Response Units: INSERT & UPDATE guarded by valid unit status & non-empty callsign
DROP POLICY IF EXISTS response_units_demo_insert ON public.response_units;
CREATE POLICY response_units_demo_insert ON public.response_units
  FOR INSERT TO anon, authenticated
  WITH CHECK (status IN ('available', 'en_route', 'on_scene') AND length(trim(callsign)) > 0);

DROP POLICY IF EXISTS response_units_demo_update ON public.response_units;
CREATE POLICY response_units_demo_update ON public.response_units
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (status IN ('available', 'en_route', 'on_scene') AND length(trim(callsign)) > 0);

-- Dispatches: INSERT & UPDATE guarded by valid dispatch status & non-empty client_sync_id
DROP POLICY IF EXISTS dispatches_demo_insert ON public.dispatches;
CREATE POLICY dispatches_demo_insert ON public.dispatches
  FOR INSERT TO anon, authenticated
  WITH CHECK (status IN ('assigned', 'arrived', 'verified_closed') AND length(trim(client_sync_id)) > 0);

DROP POLICY IF EXISTS dispatches_demo_update ON public.dispatches;
CREATE POLICY dispatches_demo_update ON public.dispatches
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (status IN ('assigned', 'arrived', 'verified_closed') AND length(trim(client_sync_id)) > 0);

-- Activity Logs: INSERT & UPDATE guarded by valid actor_role & non-empty action
DROP POLICY IF EXISTS activity_logs_demo_insert ON public.activity_logs;
CREATE POLICY activity_logs_demo_insert ON public.activity_logs
  FOR INSERT TO anon, authenticated
  WITH CHECK (actor_role IN ('ai_triage', 'commander', 'responder', 'simulator') AND length(trim(action)) > 0);

DROP POLICY IF EXISTS activity_logs_demo_update ON public.activity_logs;
CREATE POLICY activity_logs_demo_update ON public.activity_logs
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (actor_role IN ('ai_triage', 'commander', 'responder', 'simulator') AND length(trim(action)) > 0);

-- ---------------------------------------------------------------------------
-- 4. Supabase Realtime Publication
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['incidents', 'raw_reports', 'dispatches', 'response_units']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 5. Storage Bucket (`hazard-proofs`) & RLS Policies
-- ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('hazard-proofs', 'hazard-proofs', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS hazard_proofs_public_select ON storage.objects;
CREATE POLICY hazard_proofs_public_select ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'hazard-proofs');

DROP POLICY IF EXISTS hazard_proofs_demo_insert ON storage.objects;
CREATE POLICY hazard_proofs_demo_insert ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'hazard-proofs');
