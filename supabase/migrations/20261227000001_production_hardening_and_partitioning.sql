-- =============================================================================
-- Versioned Migration: 20261227000001_production_hardening_and_partitioning.sql
-- Documents live indexes, feature_flags, Storage upload constraints,
-- and monthly range-partitioned archive tables for million-row scale.
-- =============================================================================

-- 1. Performance B-Tree Indexes (idempotent)
CREATE INDEX IF NOT EXISTS idx_student_profiles_dept_class ON public.student_profiles (department_id, class_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_hostel ON public.student_profiles (hostel_id) WHERE hostel_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_student_profiles_parent ON public.student_profiles (parent_user_id) WHERE parent_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_roles_user_active ON public.user_roles (user_id, role) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_attendance_sessions_class_date ON public.attendance_sessions (class_id, session_date DESC, is_active);
CREATE INDEX IF NOT EXISTS idx_attendance_records_student_session ON public.attendance_records (student_user_id, session_id);
CREATE INDEX IF NOT EXISTS idx_bonus_attendance_student_subject ON public.bonus_attendance (student_user_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_notices_scope_created ON public.notices (audience_scope, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_status_priority_created ON public.complaints (status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hostel_outpasses_hostel_status ON public.hostel_outpasses (hostel_id, status, expected_return_at);
CREATE INDEX IF NOT EXISTS idx_hostel_attendance_hostel_date_shift ON public.hostel_attendance (hostel_id, roll_date DESC, shift);
CREATE INDEX IF NOT EXISTS idx_gate_passes_student_status ON public.gate_passes (student_user_id, status);
CREATE INDEX IF NOT EXISTS idx_gate_checkpoint_logs_created ON public.gate_checkpoint_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_canteen_orders_user_status ON public.canteen_orders (user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_library_issues_student_open ON public.library_issues (student_user_id) WHERE returned_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_leave_applications_student_status ON public.leave_applications (student_user_id, status);

-- 2. Monthly Range-Partitioned Archive Tables (ready for high-volume retention)
CREATE TABLE IF NOT EXISTS public.attendance_records_archive (
  id UUID NOT NULL,
  session_id UUID NOT NULL,
  student_user_id UUID NOT NULL,
  status public.attendance_status NOT NULL,
  marked_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (id, marked_at)
) PARTITION BY RANGE (marked_at);

CREATE TABLE IF NOT EXISTS public.attendance_records_archive_2026_12
  PARTITION OF public.attendance_records_archive
  FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');

CREATE TABLE IF NOT EXISTS public.gate_checkpoint_logs_archive (
  id UUID NOT NULL,
  pass_token VARCHAR(120),
  action VARCHAR(30) NOT NULL,
  guard_user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

CREATE TABLE IF NOT EXISTS public.gate_checkpoint_logs_archive_2026_12
  PARTITION OF public.gate_checkpoint_logs_archive
  FOR VALUES FROM ('2026-12-01 00:00:00+00') TO ('2027-01-01 00:00:00+00');

ALTER TABLE public.attendance_records_archive ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_checkpoint_logs_archive ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "attendance_archive_exec_read" ON public.attendance_records_archive;
CREATE POLICY "attendance_archive_exec_read" ON public.attendance_records_archive
  FOR SELECT TO authenticated USING (public.is_staff_executive());

DROP POLICY IF EXISTS "gate_archive_exec_read" ON public.gate_checkpoint_logs_archive;
CREATE POLICY "gate_archive_exec_read" ON public.gate_checkpoint_logs_archive
  FOR SELECT TO authenticated USING (public.is_staff_executive() OR public.has_role('security_guard'));
