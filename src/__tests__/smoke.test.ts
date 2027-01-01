import { describe, expect, it } from 'vitest';
import { evaluateStartupEnv } from '@/config/envCheck';
import { isAllowedRedirectUrl, sanitizeRedirectPath } from '@/lib/securityGuards';
import { LoadShedError, PriorityLoadShedder } from '@/lib/loadShedder';
import { indexedDbStore } from '@/lib/indexedDbStore';
import { campusService } from '@/services/campusService';
import { isChunkLoadError } from '@/utils/lazyWithRetry';
import { detectClientDeviceInfo, formatAuthError } from '@/services/sessionTracker';
import { evaluatePasswordStrength } from '@/pages/ResetPasswordPage';

function fakeJwt(role: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ role })).toString('base64url');
  return `${header}.${payload}.signature`;
}

describe('Smoke checks — boot, login safety, load shedding & storage', () => {
  it('validates startup keys and flags leaked service_role secrets safely', () => {
    const preview = evaluateStartupEnv({});
    expect(preview.status).toBe('warn');
    expect(preview.demoEnabled).toBe(true);

    const healthy = evaluateStartupEnv({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: fakeJwt('anon'),
      PROD: true,
    });
    expect(healthy.status).toBe('ok');
    expect(healthy.supabaseConfigured).toBe(true);

    const leaked = evaluateStartupEnv({
      VITE_SUPABASE_URL: 'https://example.supabase.co',
      VITE_SUPABASE_ANON_KEY: fakeJwt('service_role'),
      PROD: true,
    });
    expect(leaked.status).toBe('error');
    expect(leaked.supabaseConfigured).toBe(false);
    expect(leaked.issues.some((i) => /private server key/i.test(i.message))).toBe(true);
  });

  it('allows only own login redirect links and blocks phishing / open redirects', () => {
    expect(isAllowedRedirectUrl('/app/dashboard')).toBe(true);
    expect(isAllowedRedirectUrl('https://hiet-digital.vercel.app/app/fees')).toBe(true);
    expect(isAllowedRedirectUrl('https://evil-phishing.example/login')).toBe(false);
    expect(isAllowedRedirectUrl('//evil-phishing.example/app/dashboard')).toBe(false);
    expect(isAllowedRedirectUrl('javascript:alert(1)')).toBe(false);

    expect(sanitizeRedirectPath('https://hiet-digital.vercel.app/app/attendance?slide=1')).toBe(
      '/app/attendance?slide=1'
    );
    expect(sanitizeRedirectPath('https://evil.example/app/dashboard')).toBe('/app/dashboard');
    expect(sanitizeRedirectPath('//evil.example/app/dashboard')).toBe('/app/dashboard');
  });

  it('sheds background load under peak rush so critical payments/auth succeed', async () => {
    const shedder = new PriorityLoadShedder({
      maxConcurrent: 3,
      shedBackgroundAt: 1,
      shedNormalAt: 2,
    });

    let release!: () => void;
    const held = shedder.run(
      'critical',
      () =>
        new Promise<string>((resolve) => {
          release = () => resolve('held-done');
        })
    );

    await expect(shedder.run('background', async () => 'bg')).rejects.toBeInstanceOf(LoadShedError);
    await expect(shedder.run('critical', async () => 'payment-ok')).resolves.toBe('payment-ok');
    release();
    await expect(held).resolves.toBe('held-done');
  });

  it('persists snapshot data via indexedDbStore fallback cleanly', async () => {
    await indexedDbStore.set('smoke_key', { ok: true, count: 42 });
    const value = await indexedDbStore.get<{ ok: boolean; count: number }>('smoke_key');
    expect(value).toEqual({ ok: true, count: 42 });
    await indexedDbStore.remove('smoke_key');
    expect(await indexedDbStore.get('smoke_key')).toBeNull();
  });

  it('boots demo campus snapshot with login-ready roles intact', () => {
    const snap = campusService.getSnapshot();
    expect(snap.accounts.length).toBeGreaterThan(0);
    expect(snap.departments.length).toBeGreaterThan(0);
    expect(snap.campusZones.length).toBeGreaterThan(0);
  });

  it('detects dynamic chunk/module fetch errors for loop-safe auto-reload', () => {
    expect(
      isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://hiet-digital.vercel.app/assets/AdminSetupPage-CQEQTsR7.js'))
    ).toBe(true);
    expect(isChunkLoadError(new Error('ChunkLoadError: Loading chunk 42 failed'))).toBe(true);
    expect(isChunkLoadError(new Error('Invalid email or password'))).toBe(false);
  });

  it('formats plain auth errors, detects client device info, and scores password strength', () => {
    expect(formatAuthError('Invalid login credentials')).toMatch(/Incorrect email or password/i);
    expect(formatAuthError('Email not confirmed')).toMatch(/not confirmed/i);

    const info = detectClientDeviceInfo();
    expect(info.device_token.length).toBeGreaterThan(6);
    expect(['mobile', 'tablet', 'desktop']).toContain(info.device_type);

    expect(evaluatePasswordStrength('abc').label).toBe('Weak');
    expect(evaluatePasswordStrength('hiet2026').label).toBe('Medium');
    expect(evaluatePasswordStrength('Hiet@2026!Strong').label).toBe('Strong');
  });
});
