# Production Hardening & Scale Architecture — HIET Digital Campus

This document honestly maps all **27 production hardening & scale checklist items** to what is **implemented and verified in this repository** versus what requires **external cloud infrastructure provisioning** (we never fake managed Redis clusters, K8s autoscaling, or PITR backups in client-side JavaScript).

---

## Checklist Status Matrix

### 1. Performance
| # | Requirement | Status in Repo | Cloud / Hosting Prerequisite |
|---|---|---|---|
| 1 | **Redis caching** | Ready adapter (`cacheAsideJson` + `RedisCacheAdapter` in [`server/gateway/apiGateway.ts`](../server/gateway/apiGateway.ts)) + local `redis` service in [`docker-compose.yml`](../docker-compose.yml). | Provision managed Redis (Upstash / ElastiCache / Memorystore) and run the Node/BFF gateway against `REDIS_URL`. |
| 2 | **Paginate API results** | Implemented via `paginateArray` & `toSupabaseRange` ([`src/lib/pagination.ts`](../src/lib/pagination.ts)), [`PaginationBar.tsx`](../src/components/ui/PaginationBar.tsx), wired in PYQs, Notices, Library, Complaints, Security logs, and paginated repository queries. | None for SPA; Postgres indexes already present in `supabase/schema.sql`. |
| 3 | **Brotli compression** | Implemented in [`vite.config.ts`](../vite.config.ts) (`brotliGzipPrecompress` emitting `.br` + `.gz` sidecars in `dist/`) and `gzip_static on` in [`nginx/app.conf`](../nginx/app.conf). | Enable Brotli (`ngx_brotli` or CDN auto-Brotli on Vercel/Cloudflare) to serve `.br` directly. |
| 4 | **Lazy-load images** | Implemented in [`GalleryPage.tsx`](../src/pages/modules/GalleryPage.tsx) (`loading="lazy"`, `decoding="async"`). | None. |
| 5 | **Fix N+1 queries** | Implemented batched `campusService.getAttendanceSummaryMap(...)` used in [`RiskCompliancePage.tsx`](../src/pages/modules/RiskCompliancePage.tsx) and single-query joined fetch in [`supabaseRepository.ts`](../src/services/supabaseRepository.ts). | None. |
| 6 | **Convert photos to WebP** | Updated gallery URLs in [`campusStore.ts`](../src/services/campusStore.ts) to `fm=webp&h=506`. | Add Cloudflare Images / S3+Sharp transform pipeline for user-uploaded campus photos. |
| 7 | **Debounce search boxes** | Implemented `useDebounce` ([`src/hooks/useDebounce.ts`](../src/hooks/useDebounce.ts)) wired in `CommandSearchModal`, `MobileBottomNav`, `PyqsPage`, `NoticesPage`, and `LibraryPage`. | None. |

### 2. Security
| # | Requirement | Status in Repo | Cloud / Hosting Prerequisite |
|---|---|---|---|
| 8 | **Keep API keys on server** | Browser uses only public `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (protected by RLS). Server-only secrets cataloged in `SERVER_ONLY_SECRET_NAMES` ([`server/gateway/apiGateway.ts`](../server/gateway/apiGateway.ts)). | Store real secrets in Vault / Cloud Secret Manager / Vercel Server Env (never prefix with `VITE_`). |
| 9 | **Rate limiting** | `SlidingWindowRateLimiter` in [`src/lib/resilience.ts`](../src/lib/resilience.ts) + edge `limit_req_zone` (`20r/s`, burst `40`) in [`nginx/nginx.conf`](../nginx/nginx.conf). | Enable CDN/WAF rate limits (Cloudflare / AWS WAF) + Redis-backed limiter across replicas. |
| 10 | **Argon2id password hashing** | Policy codified in `ARGON2ID_POLICY` (`64 MiB`, `t=3`, `p=4`) inside [`server/gateway/apiGateway.ts`](../server/gateway/apiGateway.ts). Browser JS never hashes passwords. | Managed server-side by Supabase Auth (GoTrue uses bcrypt/Argon2id-class server hashing); apply `ARGON2ID_POLICY` if building a custom Node auth backend. |
| 11 | **Configure secure cookies** | `SECURE_SESSION_COOKIE_OPTIONS` (`httpOnly`, `secure`, `sameSite: 'strict'`) codified in [`server/gateway/apiGateway.ts`](../server/gateway/apiGateway.ts). | Apply inside your SSR/BFF HTTP server when issuing cookie sessions over HTTPS. |
| 12 | **Prevent SQL injection** | Parameterized PostgREST RPCs/queries in [`supabaseRepository.ts`](../src/services/supabaseRepository.ts) and bound `$1/$2/$3` SQL contract in [`server/gateway/apiGateway.ts`](../server/gateway/apiGateway.ts). | Continue banning raw string interpolation in SQL migrations and Edge Functions. |
| 13 | **RBAC** | Multi-role `user_roles` matrix + `RoleGuard` + `createRbacGuard` (`MD` isolated from System Admin; `Principal` holds `principal + admin`) + scoped Postgres RLS in [`supabase/schema.sql`](../supabase/schema.sql). | Execute `supabase/schema.sql`, `storage.sql`, and `seed.sql` in Supabase SQL Editor. |

### 3. Operations & Reliability
| # | Requirement | Status in Repo | Cloud / Hosting Prerequisite |
|---|---|---|---|
| 14 | **Automated rollbacks** | GitHub Actions workflow [`.github/workflows/ci-cd-rollback.yml`](../.github/workflows/ci-cd-rollback.yml) with `/healthz` smoke test + rollback step. | Connect your production deploy command (`kubectl rollout undo` / `vercel rollback`) and `PROD_HEALTHCHECK_URL`. |
| 15 | **Monitor p95 API latency** | `recordLatencyMs` + `getLatencyPercentiles` (`p50`/`p95`/`p99`) in [`src/lib/resilience.ts`](../src/lib/resilience.ts), emitted by `traceRequest` in `supabaseRepository.ts`. | Ship logs/metrics to Grafana, Datadog, or Prometheus alert rules (`p95 > 400ms`). |
| 16 | **API timeouts** | `withTimeout` (`8000ms` default) + `TimeoutError` in [`src/lib/resilience.ts`](../src/lib/resilience.ts), plus Nginx `proxy_read_timeout 8s` / `proxy_connect_timeout 3s`. | Tune per-endpoint timeouts when adding external AI/PDF gateways. |
| 17 | **Automated backups** | Documented below + Redis AOF (`--appendonly yes`) in [`docker-compose.yml`](../docker-compose.yml). | Enable **Supabase Pro PITR** (Point-in-Time Recovery) or daily encrypted `pg_dump` cron to S3/GCS with lifecycle retention + restore drills. |
| 18 | **OpenTelemetry tracing** | W3C `traceparent` generator (`createTraceparent`), `traceRequest`, Nginx `proxy_set_header traceparent`, and `OTEL_CONFIG_TEMPLATE` in gateway blueprint. | Deploy `@opentelemetry/sdk-node` + OTLP collector (Tempo / Honeycomb / Jaeger / Cloud Trace). |
| 19 | **Integration tests** | Vitest suite including [`src/__tests__/productionReadiness.test.ts`](../src/__tests__/productionReadiness.test.ts). | Add live staging Playwright + Supabase RLS test job in CI once staging DB secrets exist. |
| 20 | **Structured logging** | JSON `logger` with automatic redaction of `password/token/secret/apikey/authorization/cookie` in [`src/lib/resilience.ts`](../src/lib/resilience.ts). | Forward JSON stdout streams to Loki / CloudWatch / Datadog. |

### 4. UX Polish
| # | Requirement | Status in Repo |
|---|---|---|
| 21 | **Responsive layouts** | Mobile bottom nav + 3-col App Launcher, tablet & desktop dual shell (`< lg` / `>= lg`), fluid grids. |
| 22 | **Smooth page transitions** | `.animate-page-in` route wrapper in [`AppShell.tsx`](../src/components/layout/AppShell.tsx) honoring `prefers-reduced-motion`. |
| 23 | **Skeleton loaders** | `SkeletonBlock` used across dashboards & feature modules to prevent blank screens. |
| 24 | **Proper empty states** | `EmptyState` across PYQs, Notices, Library, and filtered tables. |
| 25 | **Optimistic UI** | `useOptimisticToggle` ([`src/hooks/useOptimisticToggle.ts`](../src/hooks/useOptimisticToggle.ts)) with rollback on error wired in [`EventsPage.tsx`](../src/pages/modules/EventsPage.tsx). |
| 26 | **Prevent layout shifts (CLS)** | Explicit `width={900}` / `height={506}` + `aspect-video` containers on gallery images & lightbox. |

### 5. Million-User Scale Architecture
| # | Requirement | Status in Repo | Cloud / Hosting Prerequisite |
|---|---|---|---|
| 27a | **Job queue for heavy work** | `JobQueueAdapter` + `offloadHeavyCampusJob` (`pdf_admit_cards`, `bulk_csv_import`, `whatsapp_dispatch`, `sms_fallback`) in [`server/gateway/apiGateway.ts`](../server/gateway/apiGateway.ts). | Deploy BullMQ workers connected to Redis (or Cloud Tasks / SQS). |
| 27b | **Horizontal scaling** | Read-only stateless containers (`web-1`, `web-2`) in [`docker-compose.yml`](../docker-compose.yml) + multi-stage [`Dockerfile`](../Dockerfile). | Deploy behind Kubernetes HPA / Cloud Run / ECS autoscaling + Supabase PgBouncer connection pooling + read replicas. |
| 27c | **Load balancing** | `least_conn` upstream failover proxy in [`nginx/nginx.conf`](../nginx/nginx.conf). | Use managed L7 Load Balancer / Anycast CDN (Cloudflare, AWS ALB, GCP Cloud LB). |
| 27d | **Circuit breakers** | `CircuitBreaker` (`CLOSED -> OPEN -> HALF_OPEN`) in [`src/lib/resilience.ts`](../src/lib/resilience.ts) protecting upstream calls in [`supabaseRepository.ts`](../src/services/supabaseRepository.ts). | Add per-vendor breakers (WhatsApp, SMS, Payment Gateway) in the Node BFF. |
| 27e | **Idempotency keys** | `createIdempotencyKey` + `IdempotencyStore` wired in [`CanteenPage.tsx`](../src/pages/modules/CanteenPage.tsx), [`FeesPage.tsx`](../src/pages/modules/FeesPage.tsx), `campusService.placeCanteenOrder`, and Redis contract `runWithRedisIdempotency`. | Enforce unique DB constraint on `idempotency_key` for real payment/order tables. |
| 27f | **Stateless servers** | Nginx/web replicas hold zero local session state (`read_only: true`, `/healthz` reports `stateless: true`). | Keep all mutable state exclusively in Postgres, Redis, and Object Storage. |

---

## Automated Backup Blueprint (Run on Cloud Cron / CI)
```bash
# Example daily encrypted Postgres backup command (configure DB_URL & S3_BUCKET secrets)
pg_dump --format=custom --no-owner --no-privileges "$DATABASE_POOL_URL" \
  | gzip -9 \
  > "hiet-backup-$(date -u +%Y%m%dT%H%M%SZ).dump.gz"
# Upload to versioned encrypted object storage & verify monthly restore into staging.
```

> **Honest Note:** A single React/Vite frontend by itself cannot serve 1,000,000 concurrent users. Reaching that scale requires deploying the containerized stateless stack + CDN + managed Redis + PgBouncer + Postgres read replicas + async queue workers + automated observability described above.
