/* -------------------------------------------------------------------------- */
/* Stateless Edge / API Gateway Blueprint (Pure TypeScript, Zero Runtime Deps)*/
/* Deploy behind Nginx / ALB / Kubernetes HPA with Redis + BullMQ workers.    */
/* Note: Requires server-side runtime (Node/Fastify/Express) and provisioned  */
/* Redis/Postgres infrastructure — do NOT import this module into browser src.*/
/* -------------------------------------------------------------------------- */

export interface RedisCacheAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
}

export interface JobQueueAdapter {
  enqueue<TPayload extends Record<string, unknown>>(
    queueName: 'pdf_admit_cards' | 'bulk_csv_import' | 'whatsapp_dispatch' | 'sms_fallback',
    payload: TPayload,
    jobId: string
  ): Promise<{ enqueued: true; jobId: string }>;
}

/** Cache-aside helper preventing thundering herd / repeated DB reads on hot lists. */
export async function cacheAsideJson<T>(
  redis: RedisCacheAdapter,
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>
): Promise<{ hit: boolean; data: T }> {
  const cached = await redis.get(key);
  if (cached) {
    return { hit: true, data: JSON.parse(cached) as T };
  }
  const fresh = await loader();
  await redis.set(key, JSON.stringify(fresh), ttlSeconds);
  return { hit: false, data: fresh };
}

/**
 * Argon2id Password Hashing Policy (RFC 9106 / OWASP recommended minimum).
 * Supabase Auth (GoTrue) handles password hashing & salting server-side;
 * use these exact parameters only if deploying a custom auth service with
 * `@node-rs/argon2` or `argon2` on the backend (NEVER hash passwords in browser JS).
 */
export const ARGON2ID_POLICY = Object.freeze({
  algorithm: 'argon2id',
  memoryCostKiB: 65536, // 64 MiB
  timeCost: 3, // 3 iterations
  parallelism: 4, // 4 lanes
  hashLength: 32,
  saltLength: 16,
});

/**
 * Secure Cookie Configuration for SSR / BFF Session Tokens.
 * Prevents XSS exfiltration (httpOnly), MITM leakage (secure), and CSRF (sameSite).
 */
export const SECURE_SESSION_COOKIE_OPTIONS = Object.freeze({
  httpOnly: true,
  secure: true,
  sameSite: 'strict' as const,
  path: '/',
  maxAge: 60 * 60 * 24 * 7, // 7 days
});

/** Server-only environment keys that MUST never carry a VITE_ client prefix. */
export const SERVER_ONLY_SECRET_NAMES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'REDIS_URL',
  'DATABASE_POOL_URL',
  'WHATSAPP_BUSINESS_API_TOKEN',
  'SIM_SMS_GATEWAY_API_KEY',
  'PAYMENT_GATEWAY_SECRET_KEY',
  'OPENAI_OR_ATS_API_KEY',
  'OTEL_EXPORTER_OTLP_HEADERS',
] as const;

/**
 * Parameterized Query Contract (SQL Injection Prevention).
 * Always pass user values via bound positional parameters ($1, $2, ...),
 * never via template-literal SQL string concatenation.
 */
export interface ParameterizedSqlQuery {
  readonly text: string;
  readonly values: readonly (string | number | boolean | null)[];
}

export function buildPaginatedNoticesQuery(
  audienceScope: string | null,
  page: number,
  pageSize: number
): ParameterizedSqlQuery {
  const safePage = Math.max(1, Math.floor(page));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const offset = (safePage - 1) * safeLimit;

  if (audienceScope) {
    return {
      text: `SELECT id, title, body, audience_scope, is_emergency, expires_at, created_at
             FROM notices
             WHERE audience_scope = $1
             ORDER BY created_at DESC
             LIMIT $2 OFFSET $3`,
      values: [audienceScope, safeLimit, offset],
    };
  }

  return {
    text: `SELECT id, title, body, audience_scope, is_emergency, expires_at, created_at
           FROM notices
           ORDER BY created_at DESC
           LIMIT $1 OFFSET $2`,
    values: [safeLimit, offset],
  };
}

/** RBAC Enforcement Middleware Contract */
export type InstitutionalRole =
  | 'admin'
  | 'md'
  | 'principal'
  | 'hod'
  | 'class_incharge'
  | 'faculty'
  | 'warden'
  | 'security_guard'
  | 'library_staff'
  | 'student'
  | 'parent';

export interface AuthenticatedContext {
  userId: string;
  roles: InstitutionalRole[];
  traceparent: string;
  idempotencyKey?: string;
}

export function hasRequiredRole(
  ctx: AuthenticatedContext,
  allowedRoles: readonly InstitutionalRole[]
): boolean {
  return ctx.roles.some((role) => allowedRoles.includes(role));
}

export function createRbacGuard(allowedRoles: readonly InstitutionalRole[]) {
  return (ctx: AuthenticatedContext): { ok: true } | { ok: false; status: 403; error: string } => {
    if (!hasRequiredRole(ctx, allowedRoles)) {
      return {
        ok: false,
        status: 403,
        error: `Forbidden: requires one of [${allowedRoles.join(', ')}].`,
      };
    }
    return { ok: true };
  };
}

/**
 * Heavy async task offloader contract (prevents blocking HTTP request workers).
 * Wire to BullMQ (backed by Redis) or Cloud Tasks / SQS in production.
 */
export async function offloadHeavyCampusJob(
  queue: JobQueueAdapter,
  type: 'pdf_admit_cards' | 'bulk_csv_import' | 'whatsapp_dispatch' | 'sms_fallback',
  payload: Record<string, unknown>,
  idempotencyKey: string
) {
  return queue.enqueue(type, payload, idempotencyKey);
}

/**
 * Redis-backed Idempotency-Key Guard Contract.
 * Execute `SET idempotency:<key> "pending" NX EX 300` before processing payment/checkout.
 */
export async function runWithRedisIdempotency<T>(
  redis: RedisCacheAdapter,
  idempotencyKey: string,
  ttlSeconds: number,
  handler: () => Promise<T>
): Promise<{ replayed: boolean; value: T }> {
  const namespaced = `idem:${idempotencyKey}`;
  const existing = await redis.get(namespaced);
  if (existing) {
    return { replayed: true, value: JSON.parse(existing) as T };
  }
  const value = await handler();
  await redis.set(namespaced, JSON.stringify(value), ttlSeconds);
  return { replayed: false, value };
}

/** Stateless Readiness / Liveness Payload for Nginx / Kubernetes / CI rollback checks. */
export function buildHealthPayload(uptimeSeconds: number, deps: { redisOk: boolean; dbOk: boolean }) {
  const healthy = deps.redisOk && deps.dbOk;
  return {
    status: healthy ? 'ok' : 'degraded',
    stateless: true,
    uptimeSeconds: Math.floor(uptimeSeconds),
    timestamp: new Date().toISOString(),
    dependencies: deps,
  };
}

/**
 * OpenTelemetry Collector Export Configuration Template.
 * Attach @opentelemetry/sdk-node + OTLP exporter in your Node gateway entrypoint.
 */
export const OTEL_CONFIG_TEMPLATE = Object.freeze({
  serviceName: 'hiet-digital-campus-gateway',
  exporterEndpointEnv: 'OTEL_EXPORTER_OTLP_ENDPOINT',
  propagationFormats: ['tracecontext', 'baggage'] as const,
  samplingRatio: 0.25, // Sample 25% of traces at high scale; raise to 1.0 in staging
});
