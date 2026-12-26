-- =============================================================================
-- HIET DIGITAL CAMPUS ERP — SUPABASE PRIVATE STORAGE BUCKETS & POLICIES
-- =============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('assignments-bucket', 'assignments-bucket', FALSE),
  ('pyqs-bucket', 'pyqs-bucket', FALSE),
  ('medical-certs-bucket', 'medical-certs-bucket', FALSE),
  ('achievements-bucket', 'achievements-bucket', FALSE),
  ('maintenance-bucket', 'maintenance-bucket', FALSE),
  ('resumes-bucket', 'resumes-bucket', FALSE),
  ('avatars-bucket', 'avatars-bucket', FALSE),
  ('campus-gallery-bucket', 'campus-gallery-bucket', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "users_upload_own_folder" ON storage.objects;
DROP POLICY IF EXISTS "users_read_own_or_staff" ON storage.objects;

-- Authenticated students & faculty can upload to their own user-prefixed folder
CREATE POLICY "users_upload_own_folder" ON storage.objects
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND bucket_id IN ('assignments-bucket', 'medical-certs-bucket', 'achievements-bucket', 'resumes-bucket', 'avatars-bucket', 'maintenance-bucket')
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

-- Owner or institutional staff can download private files via signed URLs
CREATE POLICY "users_read_own_or_staff" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'campus-gallery-bucket'
    OR (
      auth.uid() IS NOT NULL
      AND (
        (storage.foldername(name))[1] = auth.uid()::TEXT
        OR public.is_staff_executive()
        OR public.has_role('faculty')
        OR public.has_role('hod')
      )
    )
  );
