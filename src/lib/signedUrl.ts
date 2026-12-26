import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';

export const PRIVATE_STORAGE_BUCKETS = new Set([
  'assignments-bucket',
  'pyqs-bucket',
  'medical-certs-bucket',
  'achievements-bucket',
  'maintenance-bucket',
  'resumes-bucket',
  'avatars-bucket',
]);

export const MIN_SIGNED_URL_TTL_SECONDS = 60;
export const MAX_SIGNED_URL_TTL_SECONDS = 3600;

export function clampSignedUrlTtl(ttlSeconds: number): number {
  if (!Number.isFinite(ttlSeconds)) return 300;
  return Math.max(MIN_SIGNED_URL_TTL_SECONDS, Math.min(MAX_SIGNED_URL_TTL_SECONDS, Math.floor(ttlSeconds)));
}

/**
 * Generates an expiring signed URL for private Supabase Storage buckets.
 * Rejects path traversal and strictly bounds expiry between 60s and 3600s.
 */
export async function createExpiringSignedStorageUrl(
  bucket: string,
  objectPath: string,
  ttlSeconds: number = 300
): Promise<{ ok: boolean; signedUrl?: string; expiresAtIso?: string; error?: string }> {
  if (!PRIVATE_STORAGE_BUCKETS.has(bucket)) {
    return { ok: false, error: `Bucket "${bucket}" is not registered as a private signed-URL bucket.` };
  }
  const cleanPath = objectPath.trim().replace(/^\/+/, '');
  if (!cleanPath || cleanPath.includes('..') || cleanPath.includes('\\')) {
    return { ok: false, error: 'Invalid storage object path.' };
  }
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, error: 'Storage client is not configured.' };
  }

  const safeTtl = clampSignedUrlTtl(ttlSeconds);
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(cleanPath, safeTtl);
  if (error || !data?.signedUrl) {
    return { ok: false, error: error?.message ?? 'Could not sign private storage link.' };
  }

  return {
    ok: true,
    signedUrl: data.signedUrl,
    expiresAtIso: new Date(Date.now() + safeTtl * 1000).toISOString(),
  };
}
