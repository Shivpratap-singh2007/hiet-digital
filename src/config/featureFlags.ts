import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';

export type FeatureFlagKey =
  | 'qr_attendance'
  | 'bonus_attendance'
  | 'canteen_preorder'
  | 'two_factor_auth'
  | 'bus_live_telemetry'
  | 'placement_ats';

export interface FeatureFlagMeta {
  key: FeatureFlagKey;
  label: string;
  description: string;
  defaultEnabled: boolean;
}

export const FEATURE_FLAGS_META: FeatureFlagMeta[] = [
  {
    key: 'qr_attendance',
    label: 'Anti-Proxy QR Attendance',
    description: '7-second rotating classroom QR + GPS proximity check',
    defaultEnabled: true,
  },
  {
    key: 'bonus_attendance',
    label: 'Semester Bonus Credits',
    description: 'NCC, NSS, R&D Lab, Hackathon & event extra lectures',
    defaultEnabled: true,
  },
  {
    key: 'canteen_preorder',
    label: 'Canteen Express Pre-Order',
    description: 'Zero-queue #CAN-xxxx token ordering',
    defaultEnabled: true,
  },
  {
    key: 'two_factor_auth',
    label: 'Two-Factor TOTP Security',
    description: 'Authenticator app MFA enrollment & sign-in challenge',
    defaultEnabled: true,
  },
  {
    key: 'bus_live_telemetry',
    label: 'Bus Live Telemetry Feed',
    description: 'External college bus GPS arrival alerts',
    defaultEnabled: true,
  },
  {
    key: 'placement_ats',
    label: 'AI Resume ATS Reviewer',
    description: 'Advisory resume keyword match checker',
    defaultEnabled: true,
  },
];

const FLAGS_STORAGE_KEY = 'hiet_feature_flags_v1';
const listeners = new Set<() => void>();

function loadLocalFlags(): Record<string, boolean> {
  const defaults: Record<string, boolean> = {};
  for (const item of FEATURE_FLAGS_META) {
    defaults[item.key] = item.defaultEnabled;
  }
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(FLAGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    for (const item of FEATURE_FLAGS_META) {
      if (typeof parsed[item.key] === 'boolean') {
        defaults[item.key] = parsed[item.key] as boolean;
      }
    }
  } catch {
    // Fallback to defaults
  }
  return defaults;
}

let cachedFlags: Record<string, boolean> = loadLocalFlags();

function persistFlags(next: Record<string, boolean>): void {
  cachedFlags = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FLAGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  listeners.forEach((fn) => fn());
}

export function isFeatureEnabled(key: FeatureFlagKey): boolean {
  return cachedFlags[key] ?? true;
}

export function getAllFeatureFlags(): Record<string, boolean> {
  return { ...cachedFlags };
}

export function subscribeFeatureFlags(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function syncFeatureFlagsFromSupabase(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { data, error } = await supabase.from('feature_flags').select('key, enabled');
  if (error || !data) return;
  const merged = { ...cachedFlags };
  for (const row of data) {
    if (typeof row.key === 'string' && typeof row.enabled === 'boolean') {
      merged[row.key] = row.enabled;
    }
  }
  persistFlags(merged);
}

export async function setFeatureFlag(key: FeatureFlagKey, enabled: boolean): Promise<{ ok: boolean; error?: string }> {
  const prev = cachedFlags[key];
  persistFlags({ ...cachedFlags, [key]: enabled });

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('feature_flags')
      .update({ enabled, updated_at: new Date().toISOString() })
      .eq('key', key);
    if (error) {
      // Roll back local toggle if server rejects (e.g. non-executive role)
      persistFlags({ ...cachedFlags, [key]: prev });
      return { ok: false, error: error.message };
    }
  }
  return { ok: true };
}
