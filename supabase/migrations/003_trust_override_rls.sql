-- STRATA Phase 4 Additive RLS: Allow scoped commander trust override on raw_reports
GRANT UPDATE (trust_status, trust_weight) ON public.raw_reports TO anon, authenticated;

DROP POLICY IF EXISTS raw_reports_demo_trust_override ON public.raw_reports;
CREATE POLICY raw_reports_demo_trust_override ON public.raw_reports
  FOR UPDATE TO anon, authenticated
  USING (true)
  WITH CHECK (trust_status IN ('verified', 'flagged_stale') AND trust_weight IN (1.0, 0.1));
