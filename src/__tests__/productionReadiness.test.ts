import { beforeEach, describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { isFeatureEnabled, setFeatureFlag } from '@/config/featureFlags';
import { captureError, getCapturedErrors } from '@/lib/errorTracker';
import { paginateArray, toSupabaseRange } from '@/lib/pagination';
import {
  BackpressureError,
  CircuitBreaker,
  ConcurrencyLimiter,
  IdempotencyStore,
  InFlightDeduplicator,
  SlidingWindowRateLimiter,
  TimeoutError,
  createIdempotencyKey,
  createTraceparent,
  getLatencyPercentiles,
  logger,
  withRetryBackoff,
  withTimeout,
} from '@/lib/resilience';
import { validateUploadFile } from '@/lib/uploadValidator';
import { computeVirtualWindow } from '@/components/ui/VirtualList';
import { campusService } from '@/services/campusService';
import {
  DeadLetterQueue,
  validateServerComplaintPayload,
  verifyCsrfToken,
} from '../../server/gateway/securityHardening';
import { verifyWebhookSignature } from '../../server/gateway/webhookVerify';

describe('Production hardening & scale primitives', () => {
  beforeEach(() => {
    campusService.resetDemoStore();
  });

  it('paginates arrays accurately and calculates inclusive Supabase ranges', () => {
    const source = Array.from({ length: 14 }, (_, i) => `item-${i + 1}`);
    const page2 = paginateArray(source, 2, 5);
    expect(page2.items).toEqual(['item-6', 'item-7', 'item-8', 'item-9', 'item-10']);
    expect(page2.page).toBe(2);
    expect(page2.totalPages).toBe(3);
    expect(page2.hasPrev).toBe(true);
    expect(page2.hasNext).toBe(true);

    const clamped = paginateArray(source, 99, 5);
    expect(clamped.page).toBe(3);
    expect(clamped.items).toHaveLength(4);

    expect(toSupabaseRange(1, 10)).toEqual({ from: 0, to: 9 });
    expect(toSupabaseRange(3, 12)).toEqual({ from: 24, to: 35 });
  });

  it('transitions CircuitBreaker CLOSED -> OPEN -> HALF_OPEN -> CLOSED', async () => {
    let now = 1000;
    const breaker = new CircuitBreaker(2, 5000, () => now);
    expect(breaker.getState()).toBe('CLOSED');

    await expect(breaker.execute(() => Promise.reject(new Error('fail-1')))).rejects.toThrow('fail-1');
    expect(breaker.getState()).toBe('CLOSED');

    await expect(breaker.execute(() => Promise.reject(new Error('fail-2')))).rejects.toThrow('fail-2');
    expect(breaker.getState()).toBe('OPEN');

    // Open breaker short-circuits with fallback
    const fallbackVal = await breaker.execute(
      () => Promise.resolve('should-not-run'),
      () => 'cached-fallback'
    );
    expect(fallbackVal).toBe('cached-fallback');

    // After cooldown it probes via HALF_OPEN and recovers on success
    now = 6500;
    expect(breaker.getState()).toBe('HALF_OPEN');
    const recovered = await breaker.execute(() => Promise.resolve('upstream-ok'));
    expect(recovered).toBe('upstream-ok');
    expect(breaker.getState()).toBe('CLOSED');
  });

  it('rejects hanging promises via withTimeout with TimeoutError', async () => {
    const neverResolves = new Promise<string>(() => {});
    await expect(withTimeout(neverResolves, 25, 'slow_query')).rejects.toBeInstanceOf(TimeoutError);
    await expect(withTimeout(Promise.resolve('fast'), 200, 'fast_query')).resolves.toBe('fast');
  });

  it('deduplicates repeated operations using IdempotencyStore and keys', () => {
    const store = new IdempotencyStore();
    const key = createIdempotencyKey('payment');
    let executions = 0;

    const first = store.runOnce(key, () => {
      executions += 1;
      return 'RCP-101';
    });
    const replay = store.runOnce(key, () => {
      executions += 1;
      return 'RCP-102';
    });

    expect(first).toEqual({ deduplicated: false, result: 'RCP-101' });
    expect(replay).toEqual({ deduplicated: true, result: 'RCP-101' });
    expect(executions).toBe(1);
  });

  it('enforces sliding-window rate limits per client key', () => {
    let now = 0;
    const limiter = new SlidingWindowRateLimiter(2, 1000, () => now);
    expect(limiter.allow('ip-1').allowed).toBe(true);
    expect(limiter.allow('ip-1').allowed).toBe(true);

    const blocked = limiter.allow('ip-1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(1000);

    // Other clients remain unaffected
    expect(limiter.allow('ip-2').allowed).toBe(true);

    // Window slides forward cleanly
    now = 1001;
    expect(limiter.allow('ip-1').allowed).toBe(true);
  });

  it('computes p50/p95/p99 latency percentiles, W3C traceparent, and redacts log secrets', () => {
    const stats = getLatencyPercentiles([10, 20, 30, 40, 50, 60, 70, 80, 90, 500]);
    expect(stats.count).toBe(10);
    expect(stats.p50).toBe(50);
    expect(stats.p95).toBe(500);
    expect(stats.p99).toBe(500);

    const trace = createTraceparent();
    expect(trace.header).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);

    const entry = logger.warn(
      'auth.test',
      { userId: 'u-1', password: 'secret-value', apiKey: 'sk-live', token: 'jwt-123' },
      trace.traceId
    );
    expect(entry.meta?.userId).toBe('u-1');
    expect(entry.meta?.password).toBe('[REDACTED]');
    expect(entry.meta?.apiKey).toBe('[REDACTED]');
    expect(entry.meta?.token).toBe('[REDACTED]');
  });

  it('batches attendance summaries cleanly and deduplicates canteen orders by idempotencyKey', () => {
    const students = campusService.getDemoAccounts().filter((a) => a.studentProfile);
    const ids = students.map((s) => s.id);
    const map = campusService.getAttendanceSummaryMap(ids);
    for (const id of ids) {
      expect(Array.isArray(map[id])).toBe(true);
    }

    const initialCount = campusService.getSnapshot().canteenOrders.length;
    const idemKey = createIdempotencyKey('canteen_test');
    const orderA = campusService.placeCanteenOrder({
      userId: 'usr-std-aditya',
      customerName: 'Aditya',
      recessSlot: '11:00 AM - 11:20 AM',
      items: [{ itemId: 'cm-1', name: 'Masala Chai', qty: 2, priceInr: 15 }],
      idempotencyKey: idemKey,
    });
    const orderB = campusService.placeCanteenOrder({
      userId: 'usr-std-aditya',
      customerName: 'Aditya',
      recessSlot: '11:00 AM - 11:20 AM',
      items: [{ itemId: 'cm-1', name: 'Masala Chai', qty: 2, priceInr: 15 }],
      idempotencyKey: idemKey,
    });

    expect(orderB.tokenCode).toBe(orderA.tokenCode);
    expect(campusService.getSnapshot().canteenOrders.length).toBe(initialCount + 1);
  });

  it('verifies HMAC-SHA256 webhook signatures and rejects forged or stale payloads', () => {
    const secret = 'whsec_test_secret_123';
    const rawBody = JSON.stringify({ event: 'payment.captured', amount: 80000 });
    const ts = 1798300000;
    const validSig = createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');

    expect(
      verifyWebhookSignature({
        rawBody,
        signatureHeader: `sha256=${validSig}`,
        timestampHeader: String(ts),
        secret,
        nowUnixSeconds: ts + 30,
      })
    ).toEqual({ valid: true });

    expect(
      verifyWebhookSignature({
        rawBody: rawBody.replace('80000', '1'),
        signatureHeader: validSig,
        timestampHeader: String(ts),
        secret,
        nowUnixSeconds: ts + 30,
      })
    ).toEqual({ valid: false, reason: 'signature_mismatch' });

    expect(
      verifyWebhookSignature({
        rawBody,
        signatureHeader: validSig,
        timestampHeader: String(ts),
        secret,
        nowUnixSeconds: ts + 999,
      })
    ).toEqual({ valid: false, reason: 'stale_timestamp' });
  });

  it('captures runtime errors with trace IDs and toggles feature flags safely', async () => {
    const ev = captureError(new Error('Sample tracked failure'), 'manual', { module: 'fees' });
    expect(ev.id).toMatch(/^err_/);
    expect(getCapturedErrors()[0]?.message).toBe('Sample tracked failure');

    expect(isFeatureEnabled('canteen_preorder')).toBe(true);
    const toggleRes = await setFeatureFlag('canteen_preorder', false);
    if (toggleRes.ok) {
      expect(isFeatureEnabled('canteen_preorder')).toBe(false);
      await setFeatureFlag('canteen_preorder', true);
    } else {
      // Online RLS blocks unauthenticated feature-flag writes and rolls back safely
      expect(isFeatureEnabled('canteen_preorder')).toBe(true);
    }
    expect(isFeatureEnabled('canteen_preorder')).toBe(true);
  });

  it('retries with exponential backoff, deduplicates in-flight calls, and sheds load via backpressure', async () => {
    let attempts = 0;
    const delays: number[] = [];
    const value = await withRetryBackoff(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error('transient');
        return 'ok';
      },
      { maxAttempts: 3, baseDelayMs: 50, sleepFn: async (ms) => { delays.push(ms); } }
    );
    expect(value).toBe('ok');
    expect(attempts).toBe(3);
    expect(delays.length).toBe(2);
    expect(delays[1]).toBeGreaterThan(delays[0]);

    const deduper = new InFlightDeduplicator();
    let remoteCalls = 0;
    const [a, b] = await Promise.all([
      deduper.run('same-key', async () => {
        remoteCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return 'shared';
      }),
      deduper.run('same-key', async () => {
        remoteCalls += 1;
        return 'duplicate';
      }),
    ]);
    expect(a).toBe('shared');
    expect(b).toBe('shared');
    expect(remoteCalls).toBe(1);

    const limiter = new ConcurrencyLimiter(1, 0);
    let release!: () => void;
    const hold = limiter.run(() => new Promise<string>((r) => { release = () => r('done'); }));
    await expect(limiter.run(async () => 'overflow')).rejects.toBeInstanceOf(BackpressureError);
    release();
    await expect(hold).resolves.toBe('done');
  });

  it('validates uploads, virtual windows, CSRF tokens, server payloads, and DLQ replay', async () => {
    expect(validateUploadFile({ name: 'medical.pdf', type: 'application/pdf', size: 1024 }, 'medical-certs-bucket').ok).toBe(true);
    expect(validateUploadFile({ name: 'shell.php.pdf', type: 'application/pdf', size: 1024 }, 'medical-certs-bucket').ok).toBe(false);
    expect(validateUploadFile({ name: 'xss.svg', type: 'image/svg+xml', size: 1024 }, 'avatars-bucket').ok).toBe(false);
    expect(validateUploadFile({ name: 'huge.png', type: 'image/png', size: 9 * 1024 * 1024 }, 'avatars-bucket').ok).toBe(false);

    const win = computeVirtualWindow({ totalItems: 1000, itemHeight: 50, containerHeight: 300, scrollTop: 500, overscan: 2 });
    expect(win.startIndex).toBe(8);
    expect(win.totalHeight).toBe(50000);
    expect(win.offsetY).toBe(400);

    expect(
      verifyCsrfToken({
        cookieToken: 'abc123',
        headerToken: 'abc123',
        originHeader: 'https://hiet-digital.vercel.app',
        allowedOrigins: ['https://hiet-digital.vercel.app'],
      })
    ).toEqual({ valid: true });
    expect(
      verifyCsrfToken({
        cookieToken: 'abc123',
        headerToken: 'abc123',
        originHeader: 'https://evil.example',
        allowedOrigins: ['https://hiet-digital.vercel.app'],
      })
    ).toEqual({ valid: false, reason: 'origin_blocked' });

    expect(validateServerComplaintPayload({ category: 'Academic', priority: 'low', description: 'short', isAnonymous: true }).ok).toBe(false);
    expect(validateServerComplaintPayload({ category: 'Academic', priority: 'medium', description: 'Projector bulb flickering in LH-101.', isAnonymous: true }).ok).toBe(true);

    const dlq = new DeadLetterQueue<{ id: number }>(2);
    dlq.enqueue({ id: 'job-1', type: 'sms', payload: { id: 42 } });
    expect(await dlq.processNext(async () => { throw new Error('fail-1'); })).toBe('retried');
    expect(await dlq.processNext(async () => { throw new Error('fail-2'); })).toBe('dead_lettered');
    expect(dlq.getDeadLetters()).toHaveLength(1);
    expect(dlq.replayDeadLetter('job-1')).toBe(true);
    expect(await dlq.processNext(async () => undefined)).toBe('processed');
    expect(dlq.getDeadLetters()).toHaveLength(0);
  });
});
