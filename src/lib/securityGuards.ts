/* -------------------------------------------------------------------------- */
/* SSRF & External URL Guard — Blocks Private, Loopback & Metadata Targets    */
/* -------------------------------------------------------------------------- */

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  '169.254.169.254',
  '169.254.170.2',
  '0.0.0.0',
  '::1',
  '[::1]',
]);

function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(rawHost: string): boolean {
  const host = rawHost.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host.includes(':')) return false;
  if (host === '::' || host === '::1') return true;
  if (host.startsWith('fc') || host.startsWith('fd')) return true; // ULA private
  if (host.startsWith('fe80:')) return true; // link-local
  // IPv4-mapped IPv6 e.g. ::ffff:127.0.0.1
  if (host.startsWith('::ffff:')) {
    const tail = host.slice('::ffff:'.length);
    return isPrivateIpv4(tail);
  }
  return false;
}

export interface SafeUrlCheckResult {
  ok: boolean;
  reason?: string;
  normalizedUrl?: string;
}

export function validateSafeExternalUrl(
  rawUrl: string,
  options: { allowedHosts?: readonly string[]; allowHttp?: boolean } = {}
): SafeUrlCheckResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, reason: 'URL is required.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: 'Invalid URL format.' };
  }

  const allowedProtocols = options.allowHttp ? ['https:', 'http:'] : ['https:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    return { ok: false, reason: 'Only HTTPS URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Embedded credentials in URLs are blocked.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isPrivateIpv4(host) ||
    isPrivateIpv6(host)
  ) {
    return { ok: false, reason: 'Private, loopback, or internal metadata URLs are blocked (SSRF guard).' };
  }

  if (options.allowedHosts && options.allowedHosts.length > 0) {
    const allowed = options.allowedHosts.some((rule) => {
      const cleanRule = rule.toLowerCase();
      return cleanRule.startsWith('*.')
        ? host.endsWith(cleanRule.slice(1))
        : host === cleanRule;
    });
    if (!allowed) {
      return { ok: false, reason: `Host "${host}" is not on the approved egress allowlist.` };
    }
  }

  return { ok: true, normalizedUrl: parsed.toString() };
}

export const APPROVED_EGRESS_HOSTS = Object.freeze([
  '*.supabase.co',
  'images.unsplash.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com',
]);

/** Single unified auth error text prevents account enumeration across login failures. */
export const GENERIC_AUTH_ERROR =
  'Invalid credentials. Please check your sign-in details and try again.';
