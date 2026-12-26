-- =============================================================================
-- HIET DIGITAL CAMPUS ERP — MASTER POSTGRESQL & SUPABASE SCHEMA
-- Institution: Himachal Institute of Engineering & Technology, Shahpur (H.P.)
-- Engineered by Orbinq | Timezone Default: Asia/Kolkata (IST)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. ENUMERATIONS
-- -----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM (
    'admin', 'md', 'principal', 'hod', 'class_incharge',
    'faculty', 'warden', 'security_guard', 'library_staff',
    'student', 'parent'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.residence_type AS ENUM ('day_scholar', 'hosteler');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.gender_type AS ENUM ('male', 'female', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.hostel_type AS ENUM ('boys', 'girls');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.attendance_status AS ENUM ('present', 'absent', 'late');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.bonus_category AS ENUM (
    'rd_lab', 'ncc', 'nss', 'hackathon', 'sports', 'college_event', 'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.leave_category AS ENUM ('normal', 'medical', 'duty');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.approval_status AS ENUM (
    'pending', 'approved', 'rejected', 'checked_out', 'returned', 'expired', 'revoked'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.canteen_order_status AS ENUM ('placed', 'preparing', 'ready', 'collected', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.complaint_priority AS ENUM ('low', 'medium', 'urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 2. ORGANIZATIONAL STRUCTURE & MULTI-ROLE GOVERNANCE
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(20) UNIQUE NOT NULL,
  name VARCHAR(200) NOT NULL,
  established_year INT DEFAULT 2010,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  section VARCHAR(10) NOT NULL DEFAULT 'A',
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026-27',
  UNIQUE (department_id, semester, section, academic_year)
);

CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(200) NOT NULL,
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  credits NUMERIC(3,1) NOT NULL DEFAULT 4.0,
  faculty_user_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.hostels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(150) NOT NULL,
  hostel_type public.hostel_type NOT NULL,
  capacity INT NOT NULL DEFAULT 150,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campus_zones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(40) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  latitude NUMERIC(10,7) NOT NULL,
  longitude NUMERIC(10,7) NOT NULL,
  radius_meters INT NOT NULL DEFAULT 60,
  zone_type VARCHAR(40) NOT NULL DEFAULT 'academic',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- NOTE: Never store a single role column on profiles; roles live in user_roles.
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(200) NOT NULL,
  employee_code VARCHAR(60) UNIQUE,
  phone VARCHAR(30),
  avatar_url TEXT,
  bound_device_id VARCHAR(255),
  device_bound_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  hostel_id UUID REFERENCES public.hostels(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE NULLS NOT DISTINCT (user_id, role, department_id, class_id, hostel_id)
);

CREATE TABLE IF NOT EXISTS public.student_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  roll_no VARCHAR(50) UNIQUE NOT NULL,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  class_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  section VARCHAR(10) NOT NULL DEFAULT 'A',
  residence_type public.residence_type NOT NULL DEFAULT 'day_scholar',
  gender public.gender_type NOT NULL DEFAULT 'male',
  hostel_id UUID REFERENCES public.hostels(id) ON DELETE SET NULL,
  room_no VARCHAR(30),
  parent_name VARCHAR(150),
  parent_phone VARCHAR(30),
  parent_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  cgpa NUMERIC(4,2) DEFAULT 0.00,
  sgpa NUMERIC(4,2) DEFAULT 0.00,
  backlogs INT NOT NULL DEFAULT 0,
  exam_hall VARCHAR(80) DEFAULT 'Examination Hall A',
  exam_seat VARCHAR(20) DEFAULT 'C-3',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce strict Boys/Girls hostel gender isolation & Day Scholar integrity
CREATE OR REPLACE FUNCTION public.enforce_student_hostel_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_hostel_type public.hostel_type;
BEGIN
  IF NEW.residence_type = 'day_scholar' THEN
    NEW.hostel_id := NULL;
    NEW.room_no := NULL;
    RETURN NEW;
  END IF;

  IF NEW.hostel_id IS NOT NULL THEN
    SELECT hostel_type INTO v_hostel_type FROM public.hostels WHERE id = NEW.hostel_id;
    IF v_hostel_type = 'boys' AND NEW.gender <> 'male' THEN
      RAISE EXCEPTION 'Gender isolation violation: only male hostelers can be assigned to a Boys Hostel';
    END IF;
    IF v_hostel_type = 'girls' AND NEW.gender <> 'female' THEN
      RAISE EXCEPTION 'Gender isolation violation: only female hostelers can be assigned to a Girls Hostel';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_student_hostel ON public.student_profiles;
CREATE TRIGGER trg_enforce_student_hostel
  BEFORE INSERT OR UPDATE ON public.student_profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_student_hostel_integrity();

-- -----------------------------------------------------------------------------
-- 3. ANTI-PROXY QR ATTENDANCE, BONUS ATTENDANCE & ACADEMICS (04-12)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  session_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  room_no VARCHAR(40) NOT NULL,
  origin_lat NUMERIC(10,7) NOT NULL,
  origin_lng NUMERIC(10,7) NOT NULL,
  max_radius_meters INT NOT NULL DEFAULT 15 CHECK (max_radius_meters BETWEEN 5 AND 100),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

-- Isolated rotating QR secrets: DENY ALL RLS to prevent client token scraping
CREATE TABLE IF NOT EXISTS public.attendance_session_secrets (
  session_id UUID PRIMARY KEY REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  current_token VARCHAR(128) NOT NULL,
  previous_token VARCHAR(128),
  token_expires_at TIMESTAMPTZ NOT NULL,
  rotation_count INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.attendance_status NOT NULL DEFAULT 'present',
  marked_via VARCHAR(30) NOT NULL DEFAULT 'qr_gps',
  device_id VARCHAR(255),
  student_lat NUMERIC(10,7),
  student_lng NUMERIC(10,7),
  distance_meters NUMERIC(8,2),
  marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, student_user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_session_device
  ON public.attendance_records(session_id, device_id)
  WHERE device_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.bonus_attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  lectures_added INT NOT NULL CHECK (lectures_added BETWEEN 1 AND 25),
  category public.bonus_category NOT NULL,
  remarks TEXT NOT NULL,
  proof_path TEXT,
  awarded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.timetable_slots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  faculty_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room_no VARCHAR(40) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'scheduled'
);

CREATE TABLE IF NOT EXISTS public.syllabus_units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_number INT NOT NULL,
  title VARCHAR(200) NOT NULL,
  topics_summary TEXT,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.pyq_papers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  exam_year INT NOT NULL,
  exam_session VARCHAR(40) NOT NULL DEFAULT 'Nov-Dec',
  file_path TEXT NOT NULL,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  title VARCHAR(220) NOT NULL,
  instructions TEXT,
  attachment_path TEXT,
  due_date TIMESTAMPTZ NOT NULL,
  max_marks INT NOT NULL DEFAULT 10,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  answer_text TEXT,
  file_path TEXT,
  marks_awarded NUMERIC(5,2),
  feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  graded_at TIMESTAMPTZ,
  UNIQUE (assignment_id, student_user_id)
);

CREATE TABLE IF NOT EXISTS public.sessional_marks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  exam_label VARCHAR(40) NOT NULL,
  marks_obtained NUMERIC(5,2) NOT NULL,
  max_marks NUMERIC(5,2) NOT NULL DEFAULT 30,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.semester_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  sgpa NUMERIC(4,2) NOT NULL,
  cgpa NUMERIC(4,2) NOT NULL,
  credits_earned NUMERIC(4,1) NOT NULL,
  backlogs INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'provisional',
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_user_id, semester)
);

CREATE TABLE IF NOT EXISTS public.academic_doubts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  faculty_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  question TEXT NOT NULL,
  attachment_path TEXT,
  is_published_faq BOOLEAN NOT NULL DEFAULT FALSE,
  is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.doubt_replies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  doubt_id UUID NOT NULL REFERENCES public.academic_doubts(id) ON DELETE CASCADE,
  author_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. LOGISTICS, TRANSPORT, MESS & CANTEEN (13-16)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bus_routes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  route_code VARCHAR(30) UNIQUE NOT NULL,
  route_name VARCHAR(150) NOT NULL,
  driver_name VARCHAR(120) NOT NULL,
  driver_phone VARCHAR(30) NOT NULL,
  stops JSONB NOT NULL DEFAULT '[]'::jsonb,
  current_lat NUMERIC(10,7),
  current_lng NUMERIC(10,7),
  speed_kmh NUMERIC(5,1) DEFAULT 0,
  eta_minutes INT DEFAULT 12,
  hardware_status VARCHAR(40) NOT NULL DEFAULT 'ready_for_gps_hardware',
  last_telemetry_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.mess_weekly_menu (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  breakfast TEXT NOT NULL,
  lunch TEXT NOT NULL,
  evening_tea TEXT NOT NULL,
  dinner TEXT NOT NULL,
  nutrition_tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  UNIQUE (day_of_week)
);

CREATE TABLE IF NOT EXISTS public.canteen_menu_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(120) NOT NULL,
  category VARCHAR(60) NOT NULL,
  price_inr NUMERIC(8,2) NOT NULL,
  prep_minutes INT NOT NULL DEFAULT 8,
  is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.canteen_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  token_code VARCHAR(20) UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recess_slot VARCHAR(40) NOT NULL,
  items JSONB NOT NULL,
  total_inr NUMERIC(8,2) NOT NULL,
  status public.canteen_order_status NOT NULL DEFAULT 'placed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. EXAMINATIONS, FEES & NO-DUES CLEARANCE (17-20)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fee_ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  academic_year VARCHAR(20) NOT NULL DEFAULT '2026-27',
  total_fee_inr NUMERIC(10,2) NOT NULL,
  paid_fee_inr NUMERIC(10,2) NOT NULL DEFAULT 0,
  balance_inr NUMERIC(10,2) GENERATED ALWAYS AS (total_fee_inr - paid_fee_inr) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fee_receipts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  receipt_no VARCHAR(50) UNIQUE NOT NULL,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_inr NUMERIC(10,2) NOT NULL,
  payment_mode VARCHAR(40) NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.no_dues_clearances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  department_unit VARCHAR(40) NOT NULL CHECK (department_unit IN ('library', 'sports', 'hostel', 'accounts', 'labs')),
  status public.approval_status NOT NULL DEFAULT 'pending',
  hold_reason TEXT,
  dispute_note TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  UNIQUE (student_user_id, department_unit)
);

CREATE TABLE IF NOT EXISTS public.hall_tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exam_session VARCHAR(80) NOT NULL,
  verification_token VARCHAR(120) UNIQUE NOT NULL,
  is_eligible BOOLEAN NOT NULL DEFAULT FALSE,
  exam_hall VARCHAR(80) NOT NULL DEFAULT 'Examination Hall A',
  exam_seat VARCHAR(20) NOT NULL DEFAULT 'C-3',
  invigilator_checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. NOTIFICATIONS, ADAPTER LOGS & PRESENCE COMMAND CENTER (21-23, 28-31)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_delivery_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_phone VARCHAR(30),
  channel VARCHAR(30) NOT NULL CHECK (channel IN ('in_app', 'whatsapp_adapter', 'sim_sms_adapter')),
  template_key VARCHAR(80) NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_status VARCHAR(40) NOT NULL DEFAULT 'queued_adapter_ready',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gate_passes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  destination VARCHAR(200) NOT NULL,
  reason TEXT NOT NULL,
  requested_exit TIMESTAMPTZ NOT NULL,
  expected_return TIMESTAMPTZ NOT NULL,
  status public.approval_status NOT NULL DEFAULT 'pending',
  verification_token VARCHAR(120) UNIQUE NOT NULL,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  checked_out_at TIMESTAMPTZ,
  returned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.hostel_attendance (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hostel_id UUID NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  roll_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  shift VARCHAR(20) NOT NULL CHECK (shift IN ('morning', 'night')),
  status VARCHAR(20) NOT NULL CHECK (status IN ('in_hostel', 'out_pass', 'on_leave', 'absent')),
  marked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_user_id, roll_date, shift)
);

CREATE TABLE IF NOT EXISTS public.hostel_outpasses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hostel_id UUID NOT NULL REFERENCES public.hostels(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  destination VARCHAR(200) NOT NULL,
  reason TEXT NOT NULL,
  departure_at TIMESTAMPTZ NOT NULL,
  expected_return_at TIMESTAMPTZ NOT NULL,
  status public.approval_status NOT NULL DEFAULT 'pending',
  verification_token VARCHAR(120) UNIQUE NOT NULL,
  warden_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  warden_remarks TEXT,
  checked_out_at TIMESTAMPTZ,
  returned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.leave_applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category public.leave_category NOT NULL DEFAULT 'normal',
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  reason TEXT NOT NULL,
  medical_cert_path TEXT,
  status public.approval_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gate_checkpoint_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pass_token VARCHAR(120),
  student_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  visitor_name VARCHAR(120),
  vehicle_no VARCHAR(40),
  action VARCHAR(30) NOT NULL CHECK (action IN ('exit', 'entry', 'visitor_in', 'rejected')),
  guard_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_zone_presence (
  student_user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  zone_id UUID REFERENCES public.campus_zones(id) ON DELETE SET NULL,
  presence_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  on_campus BOOLEAN NOT NULL DEFAULT TRUE,
  source VARCHAR(40) NOT NULL DEFAULT 'qr_scan',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.faculty_daily_presence (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  faculty_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  presence_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE,
  in_college BOOLEAN NOT NULL DEFAULT TRUE,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (faculty_user_id, presence_date)
);

-- -----------------------------------------------------------------------------
-- 7. PLACEMENTS, CAMPUS LIFE, LIBRARY, EVENTS & NOTICES (24-27, 32-40)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.placement_drives (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_name VARCHAR(150) NOT NULL,
  role_title VARCHAR(150) NOT NULL,
  ctc_lpa NUMERIC(5,2) NOT NULL,
  min_cgpa NUMERIC(4,2) NOT NULL DEFAULT 6.0,
  eligible_branches TEXT[] NOT NULL DEFAULT ARRAY['CSE', 'ECE'],
  deadline DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.placement_applications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  drive_id UUID NOT NULL REFERENCES public.placement_drives(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status VARCHAR(40) NOT NULL DEFAULT 'applied',
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (drive_id, student_user_id)
);

CREATE TABLE IF NOT EXISTS public.interview_questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic VARCHAR(80) NOT NULL,
  role_track VARCHAR(80) NOT NULL,
  question TEXT NOT NULL,
  model_answer TEXT NOT NULL,
  tips TEXT
);

CREATE TABLE IF NOT EXISTS public.alumni_mentors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name VARCHAR(150) NOT NULL,
  graduation_year INT NOT NULL,
  company VARCHAR(150) NOT NULL,
  domain VARCHAR(100) NOT NULL,
  consent_public BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.mentorship_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mentor_id UUID NOT NULL REFERENCES public.alumni_mentors(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'requested',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Feature 33: Anonymous complaints MUST store submitted_by = NULL
CREATE TABLE IF NOT EXISTS public.complaints (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tracking_code VARCHAR(30) UNIQUE NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category VARCHAR(60) NOT NULL,
  priority public.complaint_priority NOT NULL DEFAULT 'medium',
  description TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'open',
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.enforce_anonymous_complaint()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_anonymous THEN
    NEW.submitted_by := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_anonymous_complaint ON public.complaints;
CREATE TRIGGER trg_enforce_anonymous_complaint
  BEFORE INSERT OR UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.enforce_anonymous_complaint();

CREATE TABLE IF NOT EXISTS public.maintenance_tickets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  location VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  photo_path TEXT,
  priority public.complaint_priority NOT NULL DEFAULT 'medium',
  status VARCHAR(30) NOT NULL DEFAULT 'open',
  reported_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lost_found_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  item_title VARCHAR(150) NOT NULL,
  found_location VARCHAR(150) NOT NULL,
  hidden_verification_hint TEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'unclaimed',
  claimant_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  handover_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_achievements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL,
  certificate_path TEXT,
  status public.approval_status NOT NULL DEFAULT 'pending',
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.library_books (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  isbn VARCHAR(40) UNIQUE NOT NULL,
  title VARCHAR(200) NOT NULL,
  author VARCHAR(150) NOT NULL,
  shelf_location VARCHAR(60) NOT NULL,
  total_copies INT NOT NULL DEFAULT 3,
  available_copies INT NOT NULL DEFAULT 3
);

CREATE TABLE IF NOT EXISTS public.library_issues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  book_id UUID NOT NULL REFERENCES public.library_books(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  issued_at DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE NOT NULL,
  returned_at DATE,
  renewal_requested BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.campus_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(180) NOT NULL,
  category VARCHAR(60) NOT NULL,
  event_date DATE NOT NULL,
  venue VARCHAR(120) NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS public.event_registrations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES public.campus_events(id) ON DELETE CASCADE,
  student_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pass_token VARCHAR(120) UNIQUE NOT NULL,
  checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (event_id, student_user_id)
);

CREATE TABLE IF NOT EXISTS public.notices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(220) NOT NULL,
  body TEXT NOT NULL,
  audience_scope VARCHAR(40) NOT NULL DEFAULT 'all',
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  hostel_id UUID REFERENCES public.hostels(id) ON DELETE SET NULL,
  is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at DATE,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 8. SECURITY DEFINER HELPERS & ANTI-PROXY RPCs
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_role(
  p_role public.app_role,
  p_dept_id UUID DEFAULT NULL,
  p_class_id UUID DEFAULT NULL,
  p_hostel_id UUID DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.is_active = TRUE
      AND ur.role = p_role
      AND (p_dept_id IS NULL OR ur.department_id = p_dept_id)
      AND (p_class_id IS NULL OR ur.class_id = p_class_id)
      AND (p_hostel_id IS NULL OR ur.hostel_id = p_hostel_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_executive()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
      AND ur.is_active = TRUE
      AND ur.role IN ('admin', 'md', 'principal')
  );
$$;

CREATE OR REPLACE FUNCTION public.haversine_distance_meters(
  lat1 NUMERIC, lng1 NUMERIC, lat2 NUMERIC, lng2 NUMERIC
)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  r CONSTANT NUMERIC := 6371000;
  dlat NUMERIC;
  dlng NUMERIC;
  a NUMERIC;
BEGIN
  dlat := RADIANS(lat2 - lat1);
  dlng := RADIANS(lng2 - lng1);
  a := SIN(dlat / 2)^2 + COS(RADIANS(lat1)) * COS(RADIANS(lat2)) * SIN(dlng / 2)^2;
  RETURN ROUND(r * 2 * ATAN2(SQRT(a), SQRT(1 - a)), 2);
END;
$$;

-- Rotate QR Token every 7s (12s expiry with 5s network grace)
CREATE OR REPLACE FUNCTION public.rotate_qr_token(p_session_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_session public.attendance_sessions%ROWTYPE;
  v_new_token VARCHAR(128);
  v_expires TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_session FROM public.attendance_sessions WHERE id = p_session_id;
  IF NOT FOUND OR NOT v_session.is_active THEN
    RAISE EXCEPTION 'Attendance session is closed or invalid';
  END IF;

  IF v_session.faculty_user_id <> auth.uid() AND NOT public.is_staff_executive() THEN
    RAISE EXCEPTION 'Unauthorized: only the session owner can rotate QR tokens';
  END IF;

  v_new_token := encode(gen_random_bytes(16), 'hex');
  v_expires := NOW() + INTERVAL '12 seconds';

  INSERT INTO public.attendance_session_secrets (session_id, current_token, token_expires_at, rotation_count)
  VALUES (p_session_id, v_new_token, v_expires, 1)
  ON CONFLICT (session_id) DO UPDATE
    SET previous_token = public.attendance_session_secrets.current_token,
        current_token = EXCLUDED.current_token,
        token_expires_at = EXCLUDED.token_expires_at,
        rotation_count = public.attendance_session_secrets.rotation_count + 1,
        updated_at = NOW();

  RETURN jsonb_build_object(
    'session_id', p_session_id,
    'token', v_new_token,
    'expires_at', v_expires
  );
END;
$$;

-- Mark QR + GPS + Device-Locked Attendance
CREATE OR REPLACE FUNCTION public.mark_qr_attendance(
  p_session_id UUID,
  p_token VARCHAR(128),
  p_lat NUMERIC,
  p_lng NUMERIC,
  p_device_id VARCHAR(255)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_session public.attendance_sessions%ROWTYPE;
  v_secret public.attendance_session_secrets%ROWTYPE;
  v_student public.student_profiles%ROWTYPE;
  v_bound_device VARCHAR(255);
  v_distance NUMERIC;
  v_zone_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_student FROM public.student_profiles WHERE user_id = v_uid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Only enrolled students can scan classroom QR attendance';
  END IF;

  SELECT * INTO v_session FROM public.attendance_sessions WHERE id = p_session_id;
  IF NOT FOUND OR NOT v_session.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'Attendance session has ended or is invalid');
  END IF;

  IF v_student.class_id IS DISTINCT FROM v_session.class_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'You are not enrolled in this session class');
  END IF;

  SELECT * INTO v_secret FROM public.attendance_session_secrets WHERE session_id = p_session_id;
  IF NOT FOUND OR v_secret.token_expires_at < NOW() OR (v_secret.current_token <> p_token AND v_secret.previous_token IS DISTINCT FROM p_token) THEN
    RETURN jsonb_build_object('success', false, 'error', 'QR code expired or invalid — please scan the live screen');
  END IF;

  v_distance := public.haversine_distance_meters(v_session.origin_lat, v_session.origin_lng, p_lat, p_lng);
  IF v_distance > v_session.max_radius_meters THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', format('Outside classroom proximity (%sm > allowed %sm)', v_distance, v_session.max_radius_meters)
    );
  END IF;

  SELECT bound_device_id INTO v_bound_device FROM public.profiles WHERE id = v_uid;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE bound_device_id = p_device_id AND id <> v_uid) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Anti-proxy block: this device is already bound to another student account');
  END IF;
  IF v_bound_device IS NULL THEN
    UPDATE public.profiles SET bound_device_id = p_device_id, device_bound_at = NOW() WHERE id = v_uid;
  ELSIF v_bound_device <> p_device_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Device mismatch: ask Admin to reset your bound device ID');
  END IF;

  INSERT INTO public.attendance_records (session_id, student_user_id, status, marked_via, device_id, student_lat, student_lng, distance_meters)
  VALUES (p_session_id, v_uid, 'present', 'qr_gps', p_device_id, p_lat, p_lng, v_distance);

  -- Automatically update Campus Zone presence
  SELECT id INTO v_zone_id FROM public.campus_zones WHERE code = 'ACADEMIC_BLOCK' LIMIT 1;
  INSERT INTO public.student_zone_presence (student_user_id, zone_id, presence_date, on_campus, source, updated_at)
  VALUES (v_uid, v_zone_id, (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE, TRUE, 'qr_scan', NOW())
  ON CONFLICT (student_user_id) DO UPDATE
    SET zone_id = EXCLUDED.zone_id, presence_date = EXCLUDED.presence_date,
        on_campus = TRUE, source = 'qr_scan', updated_at = NOW();

  RETURN jsonb_build_object('success', true, 'distance_meters', v_distance);
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('success', false, 'error', 'Attendance already marked for this session or device');
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reset_device_id(p_student_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.has_role('admin') AND NOT public.is_staff_executive() THEN
    RAISE EXCEPTION 'Only Admin / Executive staff may reset a bound device ID';
  END IF;
  UPDATE public.profiles SET bound_device_id = NULL, device_bound_at = NULL WHERE id = p_student_user_id;
END;
$$;

-- -----------------------------------------------------------------------------
-- 9. VIEWS & ROW-LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.v_student_effective_attendance AS
SELECT
  sp.user_id AS student_user_id,
  s.id AS subject_id,
  s.code AS subject_code,
  s.name AS subject_name,
  COUNT(DISTINCT asess.id) AS total_sessions,
  COUNT(DISTINCT CASE WHEN ar.status IN ('present', 'late') THEN ar.id END) AS regular_present,
  COALESCE((
    SELECT SUM(ba.lectures_added)
    FROM public.bonus_attendance ba
    WHERE ba.student_user_id = sp.user_id AND ba.subject_id = s.id
  ), 0) AS bonus_lectures,
  CASE
    WHEN COUNT(DISTINCT asess.id) = 0 THEN 100.0
    ELSE ROUND(
      LEAST(100.0,
        ((COUNT(DISTINCT CASE WHEN ar.status IN ('present', 'late') THEN ar.id END) +
          COALESCE((SELECT SUM(ba.lectures_added) FROM public.bonus_attendance ba WHERE ba.student_user_id = sp.user_id AND ba.subject_id = s.id), 0)
        )::NUMERIC / COUNT(DISTINCT asess.id)::NUMERIC) * 100.0
      ), 1
    )
  END AS effective_percentage
FROM public.student_profiles sp
JOIN public.subjects s ON s.semester = sp.semester AND s.department_id = sp.department_id
LEFT JOIN public.attendance_sessions asess ON asess.subject_id = s.id AND asess.class_id = sp.class_id
LEFT JOIN public.attendance_records ar ON ar.session_id = asess.id AND ar.student_user_id = sp.user_id
GROUP BY sp.user_id, s.id, s.code, s.name;

-- Enable RLS across all sensitive tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_session_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bonus_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hostel_outpasses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gate_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_zone_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty_daily_presence ENABLE ROW LEVEL SECURITY;

-- Profiles & Roles
CREATE POLICY "profiles_self_or_staff" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_staff_executive() OR public.has_role('faculty') OR public.has_role('hod'));

CREATE POLICY "user_roles_self_or_admin" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.is_staff_executive());

-- Secrets: STRICT DENY ALL for clients
CREATE POLICY "secrets_deny_all" ON public.attendance_session_secrets
  FOR ALL USING (FALSE) WITH CHECK (FALSE);

-- Strict Hostel Warden Isolation (Boys vs Girls)
CREATE POLICY "warden_hostel_attendance_isolation" ON public.hostel_attendance
  FOR ALL USING (
    student_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('warden', NULL, NULL, hostel_id)
  );

CREATE POLICY "warden_hostel_outpass_isolation" ON public.hostel_outpasses
  FOR ALL USING (
    student_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('security_guard')
    OR public.has_role('warden', NULL, NULL, hostel_id)
  );

-- Anonymous complaint privacy: only non-anonymous authors or staff can read
CREATE POLICY "complaints_scoped_read" ON public.complaints
  FOR SELECT USING (
    (is_anonymous = FALSE AND submitted_by = auth.uid())
    OR public.is_staff_executive()
    OR public.has_role('hod')
  );

CREATE POLICY "complaints_authenticated_insert" ON public.complaints
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Student profiles: self, linked parent, or authorized institutional staff
CREATE POLICY "student_profiles_scoped_read" ON public.student_profiles
  FOR SELECT USING (
    user_id = auth.uid()
    OR parent_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('faculty')
    OR public.has_role('hod')
    OR public.has_role('class_incharge')
    OR public.has_role('warden', NULL, NULL, hostel_id)
  );

-- Attendance sessions: students of class or faculty/executive staff
CREATE POLICY "attendance_sessions_read" ON public.attendance_sessions
  FOR SELECT USING (
    public.is_staff_executive()
    OR public.has_role('faculty')
    OR public.has_role('hod')
    OR public.has_role('class_incharge')
    OR EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.user_id = auth.uid() AND sp.class_id = attendance_sessions.class_id
    )
  );

CREATE POLICY "attendance_sessions_faculty_write" ON public.attendance_sessions
  FOR ALL USING (
    faculty_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('hod')
  );

-- Attendance records: self, parent, or faculty/executive
CREATE POLICY "attendance_records_read" ON public.attendance_records
  FOR SELECT USING (
    student_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('faculty')
    OR public.has_role('hod')
    OR public.has_role('class_incharge')
    OR EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.user_id = attendance_records.student_user_id AND sp.parent_user_id = auth.uid()
    )
  );

CREATE POLICY "attendance_records_faculty_write" ON public.attendance_records
  FOR INSERT WITH CHECK (
    public.is_staff_executive() OR public.has_role('faculty') OR public.has_role('hod') OR public.has_role('class_incharge')
  );

-- Bonus attendance: readable by student/parent/staff, writable only by faculty/HOD/class_incharge/exec
CREATE POLICY "bonus_attendance_read" ON public.bonus_attendance
  FOR SELECT USING (
    student_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('faculty')
    OR public.has_role('hod')
    OR public.has_role('class_incharge')
    OR EXISTS (
      SELECT 1 FROM public.student_profiles sp
      WHERE sp.user_id = bonus_attendance.student_user_id AND sp.parent_user_id = auth.uid()
    )
  );

CREATE POLICY "bonus_attendance_faculty_write" ON public.bonus_attendance
  FOR ALL USING (
    public.is_staff_executive() OR public.has_role('faculty') OR public.has_role('hod') OR public.has_role('class_incharge')
  );

-- Gate passes: student own, security guard, faculty/HOD/class_incharge/exec
CREATE POLICY "gate_passes_scoped" ON public.gate_passes
  FOR ALL USING (
    student_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('security_guard')
    OR public.has_role('faculty')
    OR public.has_role('hod')
    OR public.has_role('class_incharge')
  );

-- Leave applications: student own, parent read, faculty/HOD/class_incharge/exec
CREATE POLICY "leave_applications_scoped" ON public.leave_applications
  FOR ALL USING (
    student_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('faculty')
    OR public.has_role('hod')
    OR public.has_role('class_incharge')
  );

-- Campus zone presence & faculty daily presence for live MD Command Center
CREATE POLICY "student_zone_presence_scoped" ON public.student_zone_presence
  FOR ALL USING (
    student_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('hod')
    OR public.has_role('faculty')
  );

CREATE POLICY "faculty_daily_presence_scoped" ON public.faculty_daily_presence
  FOR ALL USING (
    faculty_user_id = auth.uid()
    OR public.is_staff_executive()
    OR public.has_role('hod')
  );

-- Enable Supabase Realtime for live command center & canteen queues
ALTER PUBLICATION supabase_realtime ADD TABLE public.student_zone_presence;
ALTER PUBLICATION supabase_realtime ADD TABLE public.faculty_daily_presence;
ALTER PUBLICATION supabase_realtime ADD TABLE public.canteen_orders;
