-- =============================================================================
-- Versioned Migration: 20261227000002_enterprise_audit_devices_archive_mvs.sql
-- Adds:
--   1. Active logged-in devices table (user_devices) with strict owner RLS
--   2. Tamper-proof SHA-256 hash-chained audit_logs (append-only triggers)
--   3. Default archive partitions + archive_old_records() RPC
--   4. Materialized views for instant executive reporting + gated RPCs
-- =============================================================================

-- 1. Active Logged-In Devices / Session Registry
CREATE TABLE IF NOT EXISTS public.user_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id VARCHAR(120) NOT NULL,
  device_label VARCHAR(160) NOT NULL DEFAULT 'Unknown Browser',
  user_agent TEXT,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (user_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_user_devices_user_active
  ON public.user_devices (user_id, is_revoked, last_active_at DESC);

ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_devices_select_own" ON public.user_devices;
CREATE POLICY "user_devices_select_own" ON public.user_devices
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_devices_insert_own" ON public.user_devices;
CREATE POLICY "user_devices_insert_own" ON public.user_devices
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_devices_update_own" ON public.user_devices;
CREATE POLICY "user_devices_update_own" ON public.user_devices
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "user_devices_delete_own" ON public.user_devices;
CREATE POLICY "user_devices_delete_own" ON public.user_devices
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- 2. Tamper-Proof SHA-256 Hash-Chained Audit Log
CREATE TABLE IF NOT EXISTS public.audit_logs (
  seq BIGSERIAL UNIQUE NOT NULL,
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action VARCHAR(120) NOT NULL,
  target_type VARCHAR(80),
  target_id VARCHAR(120),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  prev_hash VARCHAR(64) NOT NULL,
  row_hash VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_desc
  ON public.audit_logs (created_at DESC);

CREATE OR REPLACE FUNCTION public.compute_audit_log_hash()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev_hash VARCHAR(64);
BEGIN
  -- Serialize chain appends to prevent race forks
  PERFORM pg_advisory_xact_lock(72819402);
  SELECT al.row_hash INTO v_prev_hash
  FROM public.audit_logs al
  ORDER BY al.seq DESC
  LIMIT 1;

  NEW.prev_hash := COALESCE(v_prev_hash, repeat('0', 64));
  NEW.created_at := COALESCE(NEW.created_at, now());
  NEW.row_hash := encode(
    sha256(
      convert_to(
        NEW.prev_hash || '|' ||
        COALESCE(NEW.actor_user_id::TEXT, 'system') || '|' ||
        NEW.action || '|' ||
        COALESCE(NEW.target_type, '') || '|' ||
        COALESCE(NEW.target_id, '') || '|' ||
        NEW.details::TEXT || '|' ||
        NEW.created_at::TEXT,
        'UTF8'
      )
    ),
    'hex'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_chain ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_chain
  BEFORE INSERT ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.compute_audit_log_hash();

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and tamper-proof (% forbidden)', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_logs_exec_read" ON public.audit_logs;
CREATE POLICY "audit_logs_exec_read" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_staff_executive() OR public.has_role('admin'));

CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_action VARCHAR(120),
  p_target_type VARCHAR(80) DEFAULT NULL,
  p_target_id VARCHAR(120) DEFAULT NULL,
  p_details JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  INSERT INTO public.audit_logs (actor_user_id, action, target_type, target_id, details)
  VALUES (auth.uid(), left(p_action, 120), left(p_target_type, 80), left(p_target_id, 120), COALESCE(p_details, '{}'::jsonb))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_audit_log_chain()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r RECORD;
  v_expected_prev VARCHAR(64) := repeat('0', 64);
  v_calc_hash VARCHAR(64);
  v_checked INT := 0;
BEGIN
  IF NOT (public.is_staff_executive() OR public.has_role('admin')) THEN
    RAISE EXCEPTION 'Forbidden: executive or admin access required';
  END IF;

  FOR r IN SELECT * FROM public.audit_logs ORDER BY seq ASC LOOP
    v_checked := v_checked + 1;
    v_calc_hash := encode(
      sha256(
        convert_to(
          r.prev_hash || '|' ||
          COALESCE(r.actor_user_id::TEXT, 'system') || '|' ||
          r.action || '|' ||
          COALESCE(r.target_type, '') || '|' ||
          COALESCE(r.target_id, '') || '|' ||
          r.details::TEXT || '|' ||
          r.created_at::TEXT,
          'UTF8'
        )
      ),
      'hex'
    );
    IF r.prev_hash <> v_expected_prev OR r.row_hash <> v_calc_hash THEN
      RETURN jsonb_build_object('valid', FALSE, 'checked_rows', v_checked, 'broken_at_id', r.id);
    END IF;
    v_expected_prev := r.row_hash;
  END LOOP;

  RETURN jsonb_build_object('valid', TRUE, 'checked_rows', v_checked, 'broken_at_id', NULL);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.log_audit_event(VARCHAR, VARCHAR, VARCHAR, JSONB) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.verify_audit_log_chain() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.compute_audit_log_hash() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_audit_event(VARCHAR, VARCHAR, VARCHAR, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_audit_log_chain() TO authenticated;

-- 3. Default Archive Partitions + Automated Archival RPC
CREATE TABLE IF NOT EXISTS public.attendance_records_archive_default
  PARTITION OF public.attendance_records_archive DEFAULT;

CREATE TABLE IF NOT EXISTS public.gate_checkpoint_logs_archive_default
  PARTITION OF public.gate_checkpoint_logs_archive DEFAULT;

CREATE OR REPLACE FUNCTION public.archive_old_records(p_retention_days INT DEFAULT 180)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cutoff TIMESTAMPTZ;
  v_att_count INT := 0;
  v_gate_count INT := 0;
BEGIN
  IF NOT (public.is_staff_executive() OR public.has_role('admin')) THEN
    RAISE EXCEPTION 'Forbidden: executive or admin access required';
  END IF;
  IF p_retention_days < 30 THEN
    RAISE EXCEPTION 'Minimum retention is 30 days';
  END IF;

  v_cutoff := now() - make_interval(days => p_retention_days);

  WITH moved_att AS (
    DELETE FROM public.attendance_records
    WHERE marked_at < v_cutoff
    RETURNING id, session_id, student_user_id, status, marked_at
  )
  INSERT INTO public.attendance_records_archive (id, session_id, student_user_id, status, marked_at)
  SELECT id, session_id, student_user_id, status, marked_at FROM moved_att
  ON CONFLICT (id, marked_at) DO NOTHING;
  GET DIAGNOSTICS v_att_count = ROW_COUNT;

  WITH moved_gate AS (
    DELETE FROM public.gate_checkpoint_logs
    WHERE created_at < v_cutoff
    RETURNING id, pass_token, action, guard_user_id, created_at
  )
  INSERT INTO public.gate_checkpoint_logs_archive (id, pass_token, action, guard_user_id, created_at)
  SELECT id, pass_token, action, guard_user_id, created_at FROM moved_gate
  ON CONFLICT (id, created_at) DO NOTHING;
  GET DIAGNOSTICS v_gate_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'cutoff', v_cutoff,
    'archived_attendance_records', v_att_count,
    'archived_gate_logs', v_gate_count
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.archive_old_records(INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_old_records(INT) TO authenticated;

-- 4. Materialized Views for Instant Heavy Reports (Locked from Direct Anon API)
CREATE MATERIALIZED VIEW IF NOT EXISTS public.mv_campus_kpi_snapshot AS
SELECT
  1 AS snapshot_id,
  (SELECT COUNT(*) FROM public.student_profiles) AS total_students,
  (SELECT COUNT(*) FROM public.student_profiles WHERE residence_type = 'hosteler') AS total_hostelers,
  (SELECT COUNT(*) FROM public.departments) AS total_departments,
  (SELECT COUNT(*) FROM public.hostels) AS total_hostels,
  (SELECT COUNT(*) FROM public.notices) AS total_notices,
  (SELECT COUNT(*) FROM public.complaints WHERE status <> 'resolved') AS open_complaints,
  now() AS refreshed_at;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_campus_kpi_snapshot_id
  ON public.mv_campus_kpi_snapshot (snapshot_id);

CREATE MATERIALIZED VIEW IF NOT EXISTS public.mv_department_attendance_summary AS
SELECT
  d.id AS department_id,
  d.code,
  d.name,
  COUNT(DISTINCT sp.user_id) AS student_count,
  COALESCE(ROUND(AVG(sp.cgpa), 2), 0) AS avg_cgpa,
  COUNT(DISTINCT CASE WHEN s.is_active THEN s.id END) AS active_sessions,
  now() AS refreshed_at
FROM public.departments d
LEFT JOIN public.student_profiles sp ON sp.department_id = d.id
LEFT JOIN public.attendance_sessions s ON s.class_id = sp.class_id
GROUP BY d.id, d.code, d.name;

CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_dept_summary_id
  ON public.mv_department_attendance_summary (department_id);

REVOKE ALL ON TABLE public.mv_campus_kpi_snapshot FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mv_department_attendance_summary FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_executive_kpi_snapshot()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row JSONB;
BEGIN
  IF NOT (public.is_staff_executive() OR public.has_role('admin')) THEN
    RAISE EXCEPTION 'Forbidden: executive or admin access required';
  END IF;
  SELECT to_jsonb(t) INTO v_row FROM public.mv_campus_kpi_snapshot t LIMIT 1;
  RETURN COALESCE(v_row, '{}'::jsonb);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_department_summary_mv()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows JSONB;
BEGIN
  IF NOT (public.is_staff_executive() OR public.has_role('admin') OR public.has_role('hod')) THEN
    RAISE EXCEPTION 'Forbidden: executive, HOD, or admin access required';
  END IF;
  SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.code), '[]'::jsonb)
  INTO v_rows
  FROM public.mv_department_attendance_summary t;
  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.refresh_reporting_views()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_staff_executive() OR public.has_role('admin')) THEN
    RAISE EXCEPTION 'Forbidden: executive or admin access required';
  END IF;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_campus_kpi_snapshot;
  REFRESH MATERIALIZED VIEW CONCURRENTLY public.mv_department_attendance_summary;
  RETURN jsonb_build_object('refreshed', TRUE, 'refreshed_at', now());
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_executive_kpi_snapshot() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_department_summary_mv() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.refresh_reporting_views() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_executive_kpi_snapshot() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_department_summary_mv() TO authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_reporting_views() TO authenticated;

-- Enable RLS explicitly on partition child tables (PostgreSQL does not inherit RLS)
ALTER TABLE public.attendance_records_archive_2026_12 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_checkpoint_logs_archive_2026_12 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records_archive_default ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_checkpoint_logs_archive_default ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_archive_2026_12_exec_read" ON public.attendance_records_archive_2026_12;
CREATE POLICY "attendance_archive_2026_12_exec_read" ON public.attendance_records_archive_2026_12
  FOR SELECT TO authenticated USING (public.is_staff_executive());

DROP POLICY IF EXISTS "attendance_archive_default_exec_read" ON public.attendance_records_archive_default;
CREATE POLICY "attendance_archive_default_exec_read" ON public.attendance_records_archive_default
  FOR SELECT TO authenticated USING (public.is_staff_executive());

DROP POLICY IF EXISTS "gate_archive_2026_12_exec_read" ON public.gate_checkpoint_logs_archive_2026_12;
CREATE POLICY "gate_archive_2026_12_exec_read" ON public.gate_checkpoint_logs_archive_2026_12
  FOR SELECT TO authenticated USING (public.is_staff_executive() OR public.has_role('security_guard'));

DROP POLICY IF EXISTS "gate_archive_default_exec_read" ON public.gate_checkpoint_logs_archive_default;
CREATE POLICY "gate_archive_default_exec_read" ON public.gate_checkpoint_logs_archive_default
  FOR SELECT TO authenticated USING (public.is_staff_executive() OR public.has_role('security_guard'));
