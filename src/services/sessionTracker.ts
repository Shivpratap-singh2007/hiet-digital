import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';

export const DEVICE_TOKEN_STORAGE_KEY = 'hiet_device_token';
const HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;

export type DeviceType = 'mobile' | 'tablet' | 'desktop';

export interface DeviceSessionRecord {
  id: string;
  user_id: string;
  device_token: string;
  device_name: string;
  device_type: DeviceType;
  browser: string | null;
  os: string | null;
  last_active_at: string;
  created_at: string;
  is_revoked: boolean;
  revoked_at: string | null;
}

export interface ClientDeviceInfo {
  device_token: string;
  device_name: string;
  device_type: DeviceType;
  browser: string;
  os: string;
}

let lastHeartbeatAtMs = 0;

function safeRandomUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getOrCreateDeviceToken(): string {
  if (typeof window === 'undefined') return 'server-runtime';
  try {
    const existing = window.localStorage.getItem(DEVICE_TOKEN_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const created = safeRandomUuid();
    window.localStorage.setItem(DEVICE_TOKEN_STORAGE_KEY, created);
    return created;
  } catch {
    return safeRandomUuid();
  }
}

export function detectClientDeviceInfo(): ClientDeviceInfo {
  const device_token = getOrCreateDeviceToken();
  if (typeof navigator === 'undefined') {
    return {
      device_token,
      device_name: 'Campus Browser',
      device_type: 'desktop',
      browser: 'Browser',
      os: 'Unknown',
    };
  }

  const ua = navigator.userAgent || '';
  const isStandalonePwa =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  let os = 'Device';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPad/i.test(ua)) os = 'iPadOS';
  else if (/iPhone|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  const isTablet = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const isMobile = !isTablet && /iPhone|iPod|Android.*Mobile|Mobile/i.test(ua);
  const device_type: DeviceType = isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop';

  const appSuffix = isStandalonePwa ? ' (App)' : '';
  const device_name = `${os} • ${browser}${appSuffix}`;

  return { device_token, device_name, device_type, browser, os };
}

export function formatRelativeActiveTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 90) return 'Active now';
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    return `${mins} ${mins === 1 ? 'min' : 'mins'} ago`;
  }
  if (diffSec < 86_400) {
    const hrs = Math.floor(diffSec / 3600);
    return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'} ago`;
  }
  return `${new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })} IST`;
}

/** Formats plain, human-readable authentication errors instead of raw provider codes. */
export function formatAuthError(rawMessage?: string | null): string {
  const msg = (rawMessage ?? '').toLowerCase();
  if (!msg) return 'Unable to sign in right now. Please try again.';
  if (msg.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Account not confirmed yet. Please check your email inbox or contact Admin.';
  }
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (msg.includes('user not found')) {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (msg.includes('same password') || msg.includes('should be different')) {
    return 'New password must be different from your current password.';
  }
  if (msg.includes('network') || msg.includes('fetch')) {
    return 'Network connection issue. Please check your internet and try again.';
  }
  return rawMessage ?? 'Authentication error. Please try again.';
}

export async function registerCurrentDeviceSession(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const info = detectClientDeviceInfo();
  const nowIso = new Date().toISOString();
  lastHeartbeatAtMs = Date.now();

  await supabase
    .from('user_device_sessions')
    .upsert(
      {
        user_id: userId,
        device_token: info.device_token,
        device_name: info.device_name,
        device_type: info.device_type,
        browser: info.browser,
        os: info.os,
        last_active_at: nowIso,
        is_revoked: false,
        revoked_at: null,
      },
      { onConflict: 'user_id,device_token' }
    )
    .then(() => undefined, () => undefined);
}

export async function touchDeviceHeartbeat(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  if (Date.now() - lastHeartbeatAtMs < HEARTBEAT_INTERVAL_MS) return;
  lastHeartbeatAtMs = Date.now();
  const token = getOrCreateDeviceToken();
  await supabase
    .from('user_device_sessions')
    .update({ last_active_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('device_token', token)
    .eq('is_revoked', false)
    .then(() => undefined, () => undefined);
}

export async function listActiveDeviceSessions(userId: string): Promise<{
  sessions: DeviceSessionRecord[];
  error?: string;
}> {
  if (!isSupabaseConfigured || !supabase) {
    return { sessions: [] };
  }
  const { data, error } = await supabase
    .from('user_device_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('is_revoked', false)
    .order('last_active_at', { ascending: false });

  if (error) return { sessions: [], error: error.message };
  return { sessions: (data ?? []) as DeviceSessionRecord[] };
}

export async function isCurrentDeviceRevoked(userId: string): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const token = getOrCreateDeviceToken();
  const { data, error } = await supabase
    .from('user_device_sessions')
    .select('is_revoked')
    .eq('user_id', userId)
    .eq('device_token', token)
    .maybeSingle();

  if (error || !data) return false;
  return Boolean(data.is_revoked);
}

export async function revokeDeviceSessionById(
  sessionId: string,
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Live session required.' };
  const { error } = await supabase
    .from('user_device_sessions')
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq('id', sessionId)
    .eq('user_id', userId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function revokeCurrentDeviceSession(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const token = getOrCreateDeviceToken();
  await supabase
    .from('user_device_sessions')
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('device_token', token)
    .then(() => undefined, () => undefined);
}

export async function revokeOtherDeviceSessions(
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Live session required.' };
  const token = getOrCreateDeviceToken();
  const { error: dbErr } = await supabase
    .from('user_device_sessions')
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .neq('device_token', token)
    .eq('is_revoked', false);

  if (dbErr) return { ok: false, error: dbErr.message };

  const { error: authErr } = await supabase.auth.signOut({ scope: 'others' });
  if (authErr) return { ok: false, error: formatAuthError(authErr.message) };
  return { ok: true };
}

export async function revokeAllDeviceSessions(
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Live session required.' };
  await supabase
    .from('user_device_sessions')
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('is_revoked', false);

  const { error: authErr } = await supabase.auth.signOut({ scope: 'global' });
  if (authErr) return { ok: false, error: formatAuthError(authErr.message) };
  return { ok: true };
}

export async function revokeAllSessionsForUserByAdmin(targetUserId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase
    .from('user_device_sessions')
    .update({ is_revoked: true, revoked_at: new Date().toISOString() })
    .eq('user_id', targetUserId)
    .eq('is_revoked', false)
    .then(() => undefined, () => undefined);
}

/**
 * Listens for instant remote revocation of the current device token via:
 *   1. Boot check + visibilitychange (tab focus) + 5-min heartbeat
 *   2. Unique Realtime channel cleaned up safely via supabase.removeChannel
 */
export function startSessionRevocationGuard(
  userId: string,
  onRevoked: () => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const client = supabase;
  const currentToken = getOrCreateDeviceToken();
  let stopped = false;

  const triggerIfRevoked = async () => {
    if (stopped) return;
    const revoked = await isCurrentDeviceRevoked(userId);
    if (revoked && !stopped) {
      stopped = true;
      onRevoked();
    } else if (!stopped) {
      void touchDeviceHeartbeat(userId);
    }
  };

  void triggerIfRevoked();

  const onVisibility = () => {
    if (document.visibilityState === 'visible') {
      void triggerIfRevoked();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  const channelName = `session-guard-${safeRandomUuid()}`;
  const channel = client
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'user_device_sessions',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => {
        if (stopped) return;
        const next = payload.new as Partial<DeviceSessionRecord>;
        if (next.device_token === currentToken && next.is_revoked === true) {
          stopped = true;
          onRevoked();
        }
      }
    )
    .subscribe();

  const heartbeatTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void triggerIfRevoked();
    }
  }, HEARTBEAT_INTERVAL_MS);

  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', onVisibility);
    window.clearInterval(heartbeatTimer);
    void client.removeChannel(channel);
  };
}
