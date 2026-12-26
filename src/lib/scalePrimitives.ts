import { ConcurrencyLimiter } from '@/lib/resilience';

/* -------------------------------------------------------------------------- */
/* 1. Per-Customer / Per-Department Quota Limiter                             */
/* Stops a single tenant/user from exhausting shared campus resources.        */
/* -------------------------------------------------------------------------- */
export class TenantQuotaLimiter {
  private readonly usage = new Map<string, { count: number; windowStartMs: number }>();

  constructor(
    private readonly defaultLimitPerWindow: number,
    private readonly windowMs: number = 60_000,
    private readonly overrides: Record<string, number> = {},
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  consume(tenantId: string, units: number = 1): { allowed: boolean; remaining: number; limit: number; resetInMs: number } {
    const key = tenantId.trim() || 'anonymous';
    const limit = this.overrides[key] ?? this.defaultLimitPerWindow;
    const now = this.nowFn();
    const current = this.usage.get(key);

    if (!current || now - current.windowStartMs >= this.windowMs) {
      if (units > limit) {
        return { allowed: false, remaining: 0, limit, resetInMs: this.windowMs };
      }
      this.usage.set(key, { count: units, windowStartMs: now });
      return { allowed: true, remaining: limit - units, limit, resetInMs: this.windowMs };
    }

    const resetInMs = Math.max(0, current.windowStartMs + this.windowMs - now);
    if (current.count + units > limit) {
      return { allowed: false, remaining: Math.max(0, limit - current.count), limit, resetInMs };
    }

    current.count += units;
    return { allowed: true, remaining: limit - current.count, limit, resetInMs };
  }
}

/* -------------------------------------------------------------------------- */
/* 2. Cache Stampede Protection (Singleflight + Jittered TTL + SWR)           */
/* Ensures only 1 request recomputes an expired key while others coalesce.    */
/* -------------------------------------------------------------------------- */
interface CacheEntry<T> {
  value: T;
  freshUntilMs: number;
  staleUntilMs: number;
}

export class StampedeProtectedCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly inflight = new Map<string, Promise<T>>();

  constructor(
    private readonly nowFn: () => number = () => Date.now(),
    private readonly randomFn: () => number = () => Math.random()
  ) {}

  async getOrLoad(
    key: string,
    loader: () => Promise<T>,
    options: { ttlMs?: number; staleGraceMs?: number; jitterRatio?: number } = {}
  ): Promise<T> {
    const { ttlMs = 30_000, staleGraceMs = 30_000, jitterRatio = 0.15 } = options;
    const now = this.nowFn();
    const existing = this.store.get(key);

    if (existing && now < existing.freshUntilMs) {
      return existing.value;
    }

    const refresh = () => {
      const running = this.inflight.get(key);
      if (running) return running;
      const promise = loader()
        .then((value) => {
          const jitter = 1 + (this.randomFn() * 2 - 1) * jitterRatio;
          const safeTtl = Math.max(100, Math.round(ttlMs * jitter));
          const writtenAt = this.nowFn();
          this.store.set(key, {
            value,
            freshUntilMs: writtenAt + safeTtl,
            staleUntilMs: writtenAt + safeTtl + staleGraceMs,
          });
          return value;
        })
        .finally(() => {
          this.inflight.delete(key);
        });
      this.inflight.set(key, promise);
      return promise;
    };

    // Stale-while-revalidate: serve stale instantly while a singleflight refresh runs
    if (existing && now < existing.staleUntilMs) {
      void refresh().catch(() => undefined);
      return existing.value;
    }

    return refresh();
  }

  invalidate(key: string): void {
    this.store.delete(key);
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Bulkhead Pools (Isolated Concurrency Pools per Job Domain)              */
/* If one pool (e.g., heavy reports) saturates, critical pools stay healthy.  */
/* -------------------------------------------------------------------------- */
export type BulkheadPoolName = 'qr' | 'attendance' | 'reports' | 'uploads' | 'notifications';

export class BulkheadPools {
  private readonly pools: Record<BulkheadPoolName, ConcurrencyLimiter>;

  constructor(
    config: Partial<Record<BulkheadPoolName, { maxConcurrent: number; maxQueue: number }>> = {}
  ) {
    this.pools = {
      qr: new ConcurrencyLimiter(config.qr?.maxConcurrent ?? 24, config.qr?.maxQueue ?? 64),
      attendance: new ConcurrencyLimiter(config.attendance?.maxConcurrent ?? 16, config.attendance?.maxQueue ?? 48),
      reports: new ConcurrencyLimiter(config.reports?.maxConcurrent ?? 3, config.reports?.maxQueue ?? 10),
      uploads: new ConcurrencyLimiter(config.uploads?.maxConcurrent ?? 4, config.uploads?.maxQueue ?? 12),
      notifications: new ConcurrencyLimiter(config.notifications?.maxConcurrent ?? 8, config.notifications?.maxQueue ?? 40),
    };
  }

  run<T>(pool: BulkheadPoolName, task: () => Promise<T>): Promise<T> {
    return this.pools[pool].run(task);
  }

  stats() {
    return Object.fromEntries(
      Object.entries(this.pools).map(([name, limiter]) => [name, limiter.stats()])
    ) as Record<BulkheadPoolName, { running: number; queued: number }>;
  }
}

export const campusBulkhead = new BulkheadPools();
