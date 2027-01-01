-- Ensure seats, active library loans, classroom devices, and hall tickets can never be double-booked or duplicated.

-- 1. One exam desk per hall in student_profiles (ignoring unassigned 'TBD' seats)
CREATE UNIQUE INDEX IF NOT EXISTS ux_student_profiles_exam_seat
  ON public.student_profiles (exam_hall, exam_seat)
  WHERE exam_hall IS NOT NULL
    AND exam_seat IS NOT NULL
    AND upper(exam_hall) <> 'TBD'
    AND upper(exam_seat) <> 'TBD';

-- 2. One hall ticket per student per exam session
CREATE UNIQUE INDEX IF NOT EXISTS ux_hall_tickets_student_session
  ON public.hall_tickets (student_user_id, exam_session);

-- 3. One exam seat per hall per exam session in hall_tickets
CREATE UNIQUE INDEX IF NOT EXISTS ux_hall_tickets_session_seat
  ON public.hall_tickets (exam_session, exam_hall, exam_seat)
  WHERE exam_hall IS NOT NULL
    AND exam_seat IS NOT NULL
    AND upper(exam_hall) <> 'TBD'
    AND upper(exam_seat) <> 'TBD';

-- 4. Prevent duplicate active (unreturned) loan of the same book by the same student
CREATE UNIQUE INDEX IF NOT EXISTS ux_library_issues_active_loan
  ON public.library_issues (book_id, student_user_id)
  WHERE returned_at IS NULL;

-- 5. Anti-proxy DB guarantee: one device cannot mark two students in the same attendance session
CREATE UNIQUE INDEX IF NOT EXISTS ux_attendance_records_session_device
  ON public.attendance_records (session_id, device_id)
  WHERE device_id IS NOT NULL AND device_id <> '';

-- 6. Single-account binding: one phone device ID cannot be bound to two user profiles
CREATE UNIQUE INDEX IF NOT EXISTS ux_profiles_bound_device_id
  ON public.profiles (bound_device_id)
  WHERE bound_device_id IS NOT NULL AND bound_device_id <> '';
