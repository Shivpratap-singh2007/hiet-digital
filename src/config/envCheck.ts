export interface EnvCheckIssue {
  key: string;
  severity: 'warn' | 'error';
  message: string;
}

export interface EnvCheckReport {
  status: 'ok' | 'warn' | 'error';
  issues: EnvCheckIssue[];
  supabaseConfigured: boolean;
  demoEnabled: boolean;
  checkedAt: string;
}

function peekJwtRole(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const jsonStr =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(jsonStr) as { role?: unknown };
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

export interface EnvInputMap {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  VITE_ENABLE_DEMO_LOGIN?: string;
  VITE_ALLOWED_LOGIN_ORIGINS?: string;
  PROD?: boolean;
}

/**
 * Safely validates startup client keys without throwing or leaking any secret value.
 * Never logs key contents — reports only key names and safe diagnostic reasons.
 */
export function evaluateStartupEnv(env: EnvInputMap): EnvCheckReport {
  const issues: EnvCheckIssue[] = [];
  const url = (env.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const demoFlag = env.VITE_ENABLE_DEMO_LOGIN === 'true';
  const allowedOriginsRaw = (env.VITE_ALLOWED_LOGIN_ORIGINS ?? '').trim();

  const hasUrl = Boolean(url) && !url.includes('your-project');
  const hasKey = Boolean(anonKey) && !anonKey.includes('your-anon');

  if (!hasUrl && !hasKey) {
    issues.push({
      key: 'VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY',
      severity: 'warn',
      message: 'Backend connection keys are not set. Running safely in local preview mode.',
    });
  } else {
    if (!hasUrl) {
      issues.push({
        key: 'VITE_SUPABASE_URL',
        severity: 'error',
        message: 'Backend URL is missing or still set to a placeholder.',
      });
    } else {
      try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') {
          issues.push({
            key: 'VITE_SUPABASE_URL',
            severity: 'error',
            message: 'Backend URL must use HTTPS in production.',
          });
        }
      } catch {
        issues.push({
          key: 'VITE_SUPABASE_URL',
          severity: 'error',
          message: 'Backend URL is not a valid URL format.',
        });
      }
    }

    if (!hasKey) {
      issues.push({
        key: 'VITE_SUPABASE_ANON_KEY',
        severity: 'error',
        message: 'Public client key is missing or still set to a placeholder.',
      });
    } else {
      const jwtRole = peekJwtRole(anonKey);
      if (jwtRole === 'service_role') {
        issues.push({
          key: 'VITE_SUPABASE_ANON_KEY',
          severity: 'error',
          message: 'Private server key detected in browser config. Replace immediately with the public anon key.',
        });
      } else if (anonKey.length < 20) {
        issues.push({
          key: 'VITE_SUPABASE_ANON_KEY',
          severity: 'warn',
          message: 'Public client key looks unexpectedly short.',
        });
      }
    }
  }

  if (allowedOriginsRaw) {
    const origins = allowedOriginsRaw.split(',').map((s) => s.trim()).filter(Boolean);
    for (const origin of origins) {
      try {
        const parsed = new URL(origin);
        if (parsed.protocol !== 'https:' && env.PROD) {
          issues.push({
            key: 'VITE_ALLOWED_LOGIN_ORIGINS',
            severity: 'warn',
            message: `Origin "${origin}" should use HTTPS.`,
          });
        }
      } catch {
        issues.push({
          key: 'VITE_ALLOWED_LOGIN_ORIGINS',
          severity: 'warn',
          message: `Invalid origin entry "${origin}" ignored.`,
        });
      }
    }
  }

  const hasError = issues.some((i) => i.severity === 'error');
  const hasWarn = issues.some((i) => i.severity === 'warn');

  return {
    status: hasError ? 'error' : hasWarn ? 'warn' : 'ok',
    issues,
    supabaseConfigured: hasUrl && hasKey && !issues.some((i) => i.key === 'VITE_SUPABASE_ANON_KEY' && i.severity === 'error'),
    demoEnabled: !(hasUrl && hasKey) || demoFlag,
    checkedAt: new Date().toISOString(),
  };
}

let cachedReport: EnvCheckReport | null = null;

export function runStartupEnvCheck(): EnvCheckReport {
  const report = evaluateStartupEnv({
    VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL as string | undefined,
    VITE_SUPABASE_ANON_KEY: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
    VITE_ENABLE_DEMO_LOGIN: import.meta.env.VITE_ENABLE_DEMO_LOGIN as string | undefined,
    VITE_ALLOWED_LOGIN_ORIGINS: import.meta.env.VITE_ALLOWED_LOGIN_ORIGINS as string | undefined,
    PROD: import.meta.env.PROD,
  });
  cachedReport = report;
  if (report.status === 'error' && typeof console !== 'undefined') {
    console.warn('[Startup Env Check]', report.issues.map((i) => `${i.key}: ${i.message}`).join(' | '));
  }
  return report;
}

export function getStartupEnvReport(): EnvCheckReport {
  return cachedReport ?? runStartupEnvCheck();
}
