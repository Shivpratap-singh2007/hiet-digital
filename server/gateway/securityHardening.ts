import { timingSafeEqual } from 'node:crypto';

/* -------------------------------------------------------------------------- */
/* 1. CSRF Protection (Double-Submit Token + Origin Allowlist)                */
/* Note: Browser SPA uses Bearer JWT headers (not cookies), so ambient CSRF   */
/* is already prevented; use this helper if adding cookie-based BFF endpoints.*/
/* -------------------------------------------------------------------------- */
export function verifyCsrfToken(params: {
  cookieToken: string;
  headerToken: string;
  originHeader?: string;
  allowedOrigins: readonly string[];
}): { valid: boolean; reason?: 'origin_blocked' | 'missing_token' | 'mismatch' } {
  if (params.originHeader && !params.allowedOrigins.includes(params.originHeader)) {
    return { valid: false, reason: 'origin_blocked' };
  }
  if (!params.cookieToken || !params.headerToken) {
    return { valid: false, reason: 'missing_token' };
  }
  const a = Buffer.from(params.cookieToken, 'utf8');
  const b = Buffer.from(params.headerToken, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { valid: false, reason: 'mismatch' };
  }
  return { valid: true };
}

/* -------------------------------------------------------------------------- */
/* 2. Server-Side Input Validation Helper                                     */
/* -------------------------------------------------------------------------- */
export function validateServerComplaintPayload(input: unknown): {
  ok: boolean;
  error?: string;
  data?: { category: string; priority: 'low' | 'medium' | 'urgent'; description: string; isAnonymous: boolean };
} {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Payload must be a JSON object.' };
  }
  const raw = input as Record<string, unknown>;
  const category = String(raw.category ?? '').trim();
  const priority = String(raw.priority ?? '').trim();
  const description = String(raw.description ?? '').trim();
  const isAnonymous = Boolean(raw.isAnonymous);

  const allowedCategories = ['Infrastructure', 'Academic', 'Hostel & Mess', 'Anti-Ragging'];
  const allowedPriorities = ['low', 'medium', 'urgent'];

  if (!allowedCategories.includes(category)) {
    return { ok: false, error: 'Invalid complaint category.' };
  }
  if (!allowedPriorities.includes(priority)) {
    return { ok: false, error: 'Invalid priority value.' };
  }
  if (description.length < 10 || description.length > 2000) {
    return { ok: false, error: 'Description must be between 10 and 2000 characters.' };
  }

  return {
    ok: true,
    data: {
      category,
      priority: priority as 'low' | 'medium' | 'urgent',
      description,
      isAnonymous,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* 3. Refresh Token Rotation & Read Replica Routing Contracts                 */
/* -------------------------------------------------------------------------- */
export const REFRESH_TOKEN_ROTATION_POLICY = Object.freeze({
  rotateOnUse: true,
  reuseDetectionWindowSeconds: 10,
  accessTokenTtlSeconds: 3600,
  singleUsePasswordResetFlow: 'pkce' as const,
});

export const DB_REPLICA_ROUTING_CONTRACT = Object.freeze({
  primaryEnv: 'DATABASE_PRIMARY_POOL_URL',
  readReplicaEnv: 'DATABASE_READ_REPLICA_POOL_URL',
  routeQuery: (sql: string): 'primary' | 'replica' => {
    const firstWord = sql.trim().split(/\s+/)[0]?.toUpperCase() ?? '';
    return firstWord === 'SELECT' ? 'replica' : 'primary';
  },
});

/* -------------------------------------------------------------------------- */
/* 4. Dead-Letter Queue (DLQ) for Failed Background Jobs                      */
/* -------------------------------------------------------------------------- */
export interface QueueJob<TPayload> {
  id: string;
  type: string;
  payload: TPayload;
  attempts: number;
  lastError?: string;
}

export class DeadLetterQueue<TPayload> {
  private readonly pending: QueueJob<TPayload>[] = [];
  private readonly deadLetters: QueueJob<TPayload>[] = [];

  constructor(private readonly maxAttempts: number = 3) {}

  enqueue(job: { id: string; type: string; payload: TPayload }): void {
    this.pending.push({ ...job, attempts: 0 });
  }

  async processNext(handler: (job: QueueJob<TPayload>) => Promise<void>): Promise<'processed' | 'retried' | 'dead_lettered' | 'empty'> {
    const job = this.pending.shift();
    if (!job) return 'empty';
    job.attempts += 1;
    try {
      await handler(job);
      return 'processed';
    } catch (err) {
      job.lastError = err instanceof Error ? err.message : String(err);
      if (job.attempts >= this.maxAttempts) {
        this.deadLetters.push(job);
        return 'dead_lettered';
      }
      this.pending.push(job);
      return 'retried';
    }
  }

  replayDeadLetter(jobId: string): boolean {
    const idx = this.deadLetters.findIndex((j) => j.id === jobId);
    if (idx < 0) return false;
    const [job] = this.deadLetters.splice(idx, 1);
    job.attempts = 0;
    job.lastError = undefined;
    this.pending.push(job);
    return true;
  }

  getDeadLetters(): QueueJob<TPayload>[] {
    return [...this.deadLetters];
  }

  getPendingCount(): number {
    return this.pending.length;
  }
}

/* -------------------------------------------------------------------------- */
/* 5. Graceful Shutdown Handler (Node Gateway / Worker Entrypoint)            */
/* -------------------------------------------------------------------------- */
export function registerGracefulShutdown(params: {
  drainTimeoutMs?: number;
  closeServer: () => Promise<void>;
  flushQueues: () => Promise<void>;
  exitFn?: (code: number) => void;
}) {
  const { drainTimeoutMs = 10_000, closeServer, flushQueues, exitFn = (c) => process.exit(c) } = params;
  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(JSON.stringify({ event: 'shutdown.start', signal, ts: new Date().toISOString() }));

    const timer = setTimeout(() => {
      console.error(JSON.stringify({ event: 'shutdown.timeout', drainTimeoutMs }));
      exitFn(1);
    }, drainTimeoutMs);

    try {
      await closeServer();
      await flushQueues();
      clearTimeout(timer);
      console.info(JSON.stringify({ event: 'shutdown.clean', signal }));
      exitFn(0);
    } catch (err) {
      clearTimeout(timer);
      console.error(JSON.stringify({ event: 'shutdown.error', error: String(err) }));
      exitFn(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  return shutdown;
}
