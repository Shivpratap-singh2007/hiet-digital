/* -------------------------------------------------------------------------- */
/* Resilience, Observability, Structured Logging & Security Primitives        */
/* -------------------------------------------------------------------------- */

export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  event: string;
  traceId?: string;
  meta?: Record<string, unknown>;
}

const REDACTED_KEYS = ['password', 'token', 'secret', 'apikey', 'authorization', 'cookie'];

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    const lower = key.toLowerCase();
    safe[key] = REDACTED_KEYS.some((k) => lower.includes(k)) ? '[REDACTED]' : value;
  }
  return safe;
}

const recentLogs: StructuredLogEntry[] = [];

export const logger = {
  emit(level: LogLevel, event: string, meta?: Record<string, unknown>, traceId?: string): StructuredLogEntry {
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: 'hiet-digital-campus',
      event,
      traceId,
      meta: sanitizeMeta(meta),
    };
    recentLogs.unshift(entry);
    if (recentLogs.length > 200) recentLogs.pop();

    // Production structured JSON log format (ready for Datadog/Grafana/Loki/CloudWatch)
    if (typeof console !== 'undefined' && import.meta.env?.MODE !== 'test') {
      const serialized = JSON.stringify(entry);
      if (level === 'error') console.error(serialized);
      else if (level === 'warn') console.warn(serialized);
      else console.info(serialized);
    }
    return entry;
  },
  info: (event: string, meta?: Record<string, unknown>, traceId?: string) =>
    logger.emit('info', event, meta, traceId),
  warn: (event: string, meta?: Record<string, unknown>, traceId?: string) =>
    logger.emit('warn', event, meta, traceId),
  error: (event: string, meta?: Record<string, unknown>, traceId?: string) =>
    logger.emit('error', event, meta, traceId),
  getRecent: (): StructuredLogEntry[] => [...recentLogs],
};

/* -------------------------------------------------------------------------- */
/* OpenTelemetry-compatible W3C Trace Context + p95 Latency Tracker           */
/* -------------------------------------------------------------------------- */
function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i += 1) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createTraceparent(): { traceId: string; spanId: string; header: string } {
  const traceId = randomHex(16);
  const spanId = randomHex(8);
  return { traceId, spanId, header: `00-${traceId}-${spanId}-01` };
}

const latencySamplesMs: number[] = [];

export function recordLatencyMs(durationMs: number): void {
  if (!Number.isFinite(durationMs) || durationMs < 0) return;
  latencySamplesMs.push(durationMs);
  if (latencySamplesMs.length > 500) latencySamplesMs.shift();
}

export function getLatencyPercentiles(samples: number[] = latencySamplesMs) {
  if (samples.length === 0) {
    return { p50: 0, p95: 0, p99: 0, count: 0 };
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const pick = (pct: number) => {
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1));
    return Math.round(sorted[idx] * 10) / 10;
  };
  return {
    p50: pick(50),
    p95: pick(95),
    p99: pick(99),
    count: sorted.length,
  };
}

export async function traceRequest<T>(
  operationName: string,
  fn: (traceHeader: string) => Promise<T>,
  timeoutMs: number = 8000
): Promise<T> {
  const trace = createTraceparent();
  const started = performance.now();
  try {
    const result = await withTimeout(fn(trace.header), timeoutMs, operationName);
    const ms = Math.round((performance.now() - started) * 10) / 10;
    recordLatencyMs(ms);
    logger.info('request.ok', { operationName, durationMs: ms }, trace.traceId);
    return result;
  } catch (err) {
    const ms = Math.round((performance.now() - started) * 10) / 10;
    recordLatencyMs(ms);
    logger.error(
      'request.failed',
      { operationName, durationMs: ms, message: err instanceof Error ? err.message : String(err) },
      trace.traceId
    );
    throw err;
  }
}

/* -------------------------------------------------------------------------- */
/* API Timeout Helper (prevents hung UI or server sockets)                    */
/* -------------------------------------------------------------------------- */
export class TimeoutError extends Error {
  constructor(operation: string, timeoutMs: number) {
    super(`Request "${operation}" timed out after ${timeoutMs}ms.`);
    this.name = 'TimeoutError';
  }
}

export function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = 8000,
  operation: string = 'api_call'
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new TimeoutError(operation, timeoutMs));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/* -------------------------------------------------------------------------- */
/* Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN)                              */
/* -------------------------------------------------------------------------- */
export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private openedAtMs = 0;

  constructor(
    private readonly failureThreshold: number = 3,
    private readonly cooldownMs: number = 15_000,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  getState(): CircuitState {
    if (this.state === 'OPEN' && this.nowFn() - this.openedAtMs >= this.cooldownMs) {
      this.state = 'HALF_OPEN';
    }
    return this.state;
  }

  async execute<T>(fn: () => Promise<T>, fallback?: () => T): Promise<T> {
    const current = this.getState();
    if (current === 'OPEN') {
      if (fallback) return fallback();
      throw new Error('Circuit breaker is OPEN — upstream service temporarily bypassed.');
    }

    try {
      const value = await fn();
      this.failures = 0;
      this.state = 'CLOSED';
      return value;
    } catch (err) {
      this.failures += 1;
      if (this.failures >= this.failureThreshold || current === 'HALF_OPEN') {
        this.state = 'OPEN';
        this.openedAtMs = this.nowFn();
      }
      if (fallback) return fallback();
      throw err;
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Idempotency Key Guard (prevents double payments / duplicate orders)        */
/* -------------------------------------------------------------------------- */
export function createIdempotencyKey(scope: string): string {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `idem_${scope}_${id}`;
}

export class IdempotencyStore {
  private readonly cache = new Map<string, { value: unknown; expiresAtMs: number }>();

  runOnce<T>(key: string, fn: () => T, ttlMs: number = 60_000): { deduplicated: boolean; result: T } {
    const now = Date.now();
    const existing = this.cache.get(key);
    if (existing && existing.expiresAtMs > now) {
      return { deduplicated: true, result: existing.value as T };
    }
    const result = fn();
    this.cache.set(key, { value: result, expiresAtMs: now + ttlMs });
    return { deduplicated: false, result };
  }

  clearExpired(): void {
    const now = Date.now();
    for (const [k, v] of this.cache.entries()) {
      if (v.expiresAtMs <= now) this.cache.delete(k);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Sliding-Window Rate Limiter (stops abusive bursts / bots)                  */
/* -------------------------------------------------------------------------- */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  allow(clientKey: string): { allowed: boolean; remaining: number; retryAfterMs: number } {
    const now = this.nowFn();
    const cutoff = now - this.windowMs;
    const recent = (this.buckets.get(clientKey) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: Math.max(0, oldest + this.windowMs - now),
      };
    }

    recent.push(now);
    this.buckets.set(clientKey, recent);
    return {
      allowed: true,
      remaining: this.maxRequests - recent.length,
      retryAfterMs: 0,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Retry with Exponential Backoff + Jitter                                    */
/* -------------------------------------------------------------------------- */
export async function withRetryBackoff<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    shouldRetry?: (err: unknown) => boolean;
    sleepFn?: (ms: number) => Promise<void>;
  } = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelayMs = 150,
    maxDelayMs = 2000,
    shouldRetry = () => true,
    sleepFn = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  } = options;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || !shouldRetry(err)) break;
      const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const jitter = Math.floor(Math.random() * Math.max(10, Math.floor(exp * 0.25)));
      await sleepFn(exp + jitter);
    }
  }
  throw lastError;
}

/* -------------------------------------------------------------------------- */
/* In-Flight Request Deduplicator (stops duplicate concurrent API calls)      */
/* -------------------------------------------------------------------------- */
export class InFlightDeduplicator {
  private readonly inflight = new Map<string, Promise<unknown>>();

  run<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inflight.get(key);
    if (existing) return existing as Promise<T>;

    const promise = fn().finally(() => {
      this.inflight.delete(key);
    });
    this.inflight.set(key, promise);
    return promise;
  }

  getActiveCount(): number {
    return this.inflight.size;
  }
}

/* -------------------------------------------------------------------------- */
/* Backpressure / Bounded Concurrency Queue (sheds load instead of drowning)  */
/* -------------------------------------------------------------------------- */
export class BackpressureError extends Error {
  readonly status = 429;
  constructor(message = 'Server busy — queue capacity exceeded. Please retry shortly.') {
    super(message);
    this.name = 'BackpressureError';
  }
}

export class ConcurrencyLimiter {
  private running = 0;
  private readonly queue: (() => void)[] = [];

  constructor(
    private readonly maxConcurrent: number,
    private readonly maxQueueSize: number
  ) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.running >= this.maxConcurrent) {
      if (this.queue.length >= this.maxQueueSize) {
        throw new BackpressureError();
      }
      await new Promise<void>((resolve) => this.queue.push(resolve));
    }

    this.running += 1;
    try {
      return await fn();
    } finally {
      this.running -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }

  stats() {
    return { running: this.running, queued: this.queue.length };
  }
}
