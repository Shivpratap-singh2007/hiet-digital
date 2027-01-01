-- Active Device Sessions tracking, strict RLS, Realtime updates & admin lost-phone revocation.

CREATE TABLE IF NOT EXISTS public.user_device_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_token text NOT NULL,
  device_name text NOT NULL,
  device_type text NOT NULL CHECK (device_type IN ('mobile', 'tablet', 'desktop')),
  browser text,
  os text,
  last_active_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  is_revoked boolean NOT NULL DEFAULT false,
  revoked_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_user_device_sessions_user_token
  ON public.user_device_sessions (user_id, device_token);

CREATE INDEX IF NOT EXISTS idx_user_device_sessions_user_active
  ON public.user_device_sessions (user_id, last_active_at DESC)
  WHERE is_revoked = false;

ALTER TABLE public.user_device_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_device_sessions_select_own ON public.user_device_sessions;
CREATE POLICY user_device_sessions_select_own
  ON public.user_device_sessions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_device_sessions_insert_own ON public.user_device_sessions;
CREATE POLICY user_device_sessions_insert_own
  ON public.user_device_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_device_sessions_update_own ON public.user_device_sessions;
CREATE POLICY user_device_sessions_update_own
  ON public.user_device_sessions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_device_sessions_admin_select ON public.user_device_sessions;
CREATE POLICY user_device_sessions_admin_select
  ON public.user_device_sessions
  FOR SELECT
  TO authenticated
  USING (public.has_role('admin'));

DROP POLICY IF EXISTS user_device_sessions_admin_update ON public.user_device_sessions;
CREATE POLICY user_device_sessions_admin_update
  ON public.user_device_sessions
  FOR UPDATE
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.user_device_sessions;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Kick out lost/stolen phones automatically whenever an Admin resets a bound Device ID
CREATE OR REPLACE FUNCTION public.admin_reset_device_id(p_student_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
BEGIN
  IF NOT public.has_role('admin') AND NOT public.is_staff_executive() THEN
    RAISE EXCEPTION 'Only Admin / Executive staff may reset a bound device ID';
  END IF;
  UPDATE public.profiles
     SET bound_device_id = NULL, device_bound_at = NULL
   WHERE id = p_student_user_id;
  UPDATE public.user_device_sessions
     SET is_revoked = true, revoked_at = now()
   WHERE user_id = p_student_user_id AND is_revoked = false;
  UPDATE public.user_devices
     SET is_revoked = true
   WHERE user_id = p_student_user_id AND is_revoked = false;
END;
$function$;
