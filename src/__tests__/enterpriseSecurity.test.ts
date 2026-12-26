import { describe, expect, it } from 'vitest';
import {
  APPROVED_EGRESS_HOSTS,
  GENERIC_AUTH_ERROR,
  validateSafeExternalUrl,
} from '@/lib/securityGuards';
import {
  decryptSensitiveField,
  encryptSensitiveField,
  isEncryptedField,
  maskSensitiveValue,
} from '@/lib/fieldCrypto';
import { PRIVATE_STORAGE_BUCKETS, clampSignedUrlTtl } from '@/lib/signedUrl';
import {
  BulkheadPools,
  StampedeProtectedCache,
  TenantQuotaLimiter,
} from '@/lib/scalePrimitives';
import {
  EventStreamBus,
  PriorityJobQueue,
  ServiceRegistry,
  assertSafeEgressUrl,
  checkAdminGatewayAccess,
  formatSseEvent,
  selectHealthyRegion,
  verifyMtlsHeaders,
} from '../../server/gateway/enterprisePlatform';

describe('Enterprise security, resilience & distributed scale suite', () => {
  it('blocks SSRF targets (loopback, RFC1918, cloud metadata, non-HTTPS) and allows safe HTTPS URLs', () => {
    expect(validateSafeExternalUrl('https://images.unsplash.com/photo-123').ok).toBe(true);
    expect(validateSafeExternalUrl('http://images.unsplash.com/photo-123').ok).toBe(false);
    expect(validateSafeExternalUrl('https://127.0.0.1/admin').ok).toBe(false);
    expect(validateSafeExternalUrl('https://localhost:8080/health').ok).toBe(false);
    expect(validateSafeExternalUrl('https://169.254.169.254/latest/meta-data').ok).toBe(false);
    expect(validateSafeExternalUrl('https://10.0.0.5/internal').ok).toBe(false);
    expect(validateSafeExternalUrl('https://192.168.1.10/router').ok).toBe(false);
    expect(validateSafeExternalUrl('https://[::1]/secret').ok).toBe(false);
    expect(validateSafeExternalUrl('javascript:alert(1)').ok).toBe(false);

    expect(
      validateSafeExternalUrl('https://demo.supabase.co/rest/v1', {
        allowedHosts: APPROVED_EGRESS_HOSTS,
      }).ok
    ).toBe(true);
    expect(
      validateSafeExternalUrl('https://evil.example/exfil', {
        allowedHosts: APPROVED_EGRESS_HOSTS,
      }).ok
    ).toBe(false);

    expect(GENERIC_AUTH_ERROR).not.toMatch(/not found|no account|wrong password/i);
  });

  it('encrypts sensitive fields with AES-256-GCM using unique IVs and detects tampering', async () => {
    const key = 'test-campus-master-secret-key-2026';
    const ct1 = await encryptSensitiveField('+91 94180 12345', key);
    const ct2 = await encryptSensitiveField('+91 94180 12345', key);
    expect(isEncryptedField(ct1)).toBe(true);
    expect(ct1).not.toBe(ct2); // Random IV prevents ciphertext correlation
    expect(await decryptSensitiveField(ct1, key)).toBe('+91 94180 12345');

    // Wrong key fails authentication tag verification
    await expect(decryptSensitiveField(ct1, 'wrong-secret-key-999999')).rejects.toThrow();
    expect(maskSensitiveValue('+919418012345', 4)).toBe('********2345');
  });

  it('bounds signed URL expiries and isolates private buckets', () => {
    expect(clampSignedUrlTtl(5)).toBe(60);
    expect(clampSignedUrlTtl(300)).toBe(300);
    expect(clampSignedUrlTtl(99999)).toBe(3600);
    expect(PRIVATE_STORAGE_BUCKETS.has('medical-certs-bucket')).toBe(true);
    expect(PRIVATE_STORAGE_BUCKETS.has('campus-gallery-bucket')).toBe(false);
  });

  it('enforces per-tenant quotas, prevents cache stampedes, and isolates bulkhead pools', async () => {
    let now = 0;
    const quota = new TenantQuotaLimiter(2, 1000, { 'dept-cse': 3 }, () => now);
    expect(quota.consume('dept-ece').allowed).toBe(true);
    expect(quota.consume('dept-ece').allowed).toBe(true);
    expect(quota.consume('dept-ece').allowed).toBe(false);
    expect(quota.consume('dept-cse').allowed).toBe(true); // isolated override

    now = 1001;
    expect(quota.consume('dept-ece').allowed).toBe(true);

    let loads = 0;
    const cache = new StampedeProtectedCache<string>(() => now, () => 0.5);
    const [r1, r2, r3] = await Promise.all([
      cache.getOrLoad('kpi', async () => {
        loads += 1;
        await new Promise((r) => setTimeout(r, 10));
        return 'fresh-v1';
      }),
      cache.getOrLoad('kpi', async () => {
        loads += 1;
        return 'dup';
      }),
      cache.getOrLoad('kpi', async () => {
        loads += 1;
        return 'dup2';
      }),
    ]);
    expect(r1).toBe('fresh-v1');
    expect(r2).toBe('fresh-v1');
    expect(r3).toBe('fresh-v1');
    expect(loads).toBe(1);

    // Bulkhead isolation: saturating reports does NOT block qr pool
    const pools = new BulkheadPools({
      reports: { maxConcurrent: 1, maxQueue: 0 },
      qr: { maxConcurrent: 2, maxQueue: 2 },
    });
    let releaseReport!: () => void;
    const heavy = pools.run('reports', () => new Promise<string>((r) => { releaseReport = () => r('report-done'); }));
    await expect(pools.run('reports', async () => 'blocked')).rejects.toThrow();
    await expect(pools.run('qr', async () => 'qr-ok')).resolves.toBe('qr-ok');
    releaseReport();
    await expect(heavy).resolves.toBe('report-done');
  });

  it('verifies mTLS headers, admin access gateway, egress allowlist, priority queue, streaming, discovery & failover', () => {
    expect(
      verifyMtlsHeaders({
        'x-ssl-client-verify': 'SUCCESS',
        'x-ssl-client-s-dn': 'CN=hiet-worker.internal,O=HIET',
      }).trusted
    ).toBe(true);
    expect(
      verifyMtlsHeaders({
        'x-ssl-client-verify': 'SUCCESS',
        'x-ssl-client-s-dn': 'CN=rogue.evil,O=Attacker',
      }).trusted
    ).toBe(false);

    expect(checkAdminGatewayAccess({ roles: ['md'], aalLevel: 'aal2' }).allowed).toBe(false);
    expect(checkAdminGatewayAccess({ roles: ['principal'], aalLevel: 'aal1' }).allowed).toBe(false);
    expect(
      checkAdminGatewayAccess({
        roles: ['principal'],
        aalLevel: 'aal2',
        clientIp: '10.1.1.5',
        allowedIps: ['10.1.1.5'],
        gatewaySecretHeader: 'gw_sec_123',
        expectedGatewaySecret: 'gw_sec_123',
      }).allowed
    ).toBe(true);

    expect(() => assertSafeEgressUrl('https://evil.example/data', APPROVED_EGRESS_HOSTS)).toThrow();
    expect(assertSafeEgressUrl('https://abc.supabase.co/rest/v1', APPROVED_EGRESS_HOSTS)).toBe(
      'https://abc.supabase.co/rest/v1'
    );

    const pq = new PriorityJobQueue<string>();
    pq.enqueue({ id: 'l1', priority: 'low', type: 'digest', payload: 'low' });
    pq.enqueue({ id: 'c1', priority: 'critical', type: 'sos', payload: 'sos' });
    pq.enqueue({ id: 'h1', priority: 'high', type: 'qr', payload: 'qr' });
    expect(pq.dequeue()?.id).toBe('c1');
    expect(pq.dequeue()?.id).toBe('h1');
    expect(pq.dequeue()?.id).toBe('l1');

    const bus = new EventStreamBus<{ msg: string }>(5);
    const e1 = bus.publish('attendance', { msg: 'scan-1' });
    bus.publish('attendance', { msg: 'scan-2' });
    expect(bus.replayFrom(e1.offset, 'attendance')).toHaveLength(1);
    expect(formatSseEvent(e1)).toContain('event: attendance');

    let now = 0;
    const reg = new ServiceRegistry(1000, () => now);
    reg.register({ id: 'n1', service: 'attendance', region: 'bom1', endpoint: 'https://n1' });
    reg.register({ id: 'n2', service: 'attendance', region: 'sin1', endpoint: 'https://n2' });
    expect(reg.resolve('attendance', 'bom1')?.id).toBe('n1');
    // Round-robin cursor advances cleanly: next picks n2, then wraps back to n1
    expect(reg.resolve('attendance')?.id).toBe('n2');
    expect(reg.resolve('attendance')?.id).toBe('n1');
    now = 2000;
    expect(reg.resolve('attendance')).toBeNull();

    expect(
      selectHealthyRegion([
        { region: 'bom1', url: 'https://bom', healthy: false, latencyMs: 20 },
        { region: 'sin1', url: 'https://sin', healthy: true, latencyMs: 70 },
        { region: 'iad1', url: 'https://iad', healthy: true, latencyMs: 200 },
      ])?.region
    ).toBe('sin1');
  });
});
