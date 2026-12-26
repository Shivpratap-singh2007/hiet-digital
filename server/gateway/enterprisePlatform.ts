import { timingSafeEqual } from 'node:crypto';
import { validateSafeExternalUrl } from '../../src/lib/securityGuards';

/* -------------------------------------------------------------------------- */
/* 1. mTLS Service-to-Service Verification Policy                             */
/* -------------------------------------------------------------------------- */
export interface MtlsVerificationResult {
  trusted: boolean;
  subject?: string;
  reason?: 'missing_cert' | 'verify_failed' | 'untrusted_cn';
}

export const MTLS_POLICY = Object.freeze({
  minTlsVersion: 'TLSv1.3' as const,
  requireClientCertificate: true,
  trustedServiceCNs: [
    'hiet-gateway.internal',
    'hiet-worker.internal',
    'hiet-webhook-relay.internal',
  ] as readonly string[],
});

export function verifyMtlsHeaders(headers: Record<string, string | undefined>): MtlsVerificationResult {
  const verify = (headers['x-ssl-client-verify'] ?? '').toUpperCase();
  const dn = headers['x-ssl-client-s-dn'] ?? '';
  if (!verify) return { trusted: false, reason: 'missing_cert' };
  if (verify !== 'SUCCESS') return { trusted: false, reason: 'verify_failed' };

  const cnMatch = /CN=([^,/]+)/i.exec(dn);
  const cn = cnMatch?.[1]?.trim() ?? '';
  if (!MTLS_POLICY.trustedServiceCNs.includes(cn)) {
    return { trusted: false, reason: 'untrusted_cn' };
  }
  return { trusted: true, subject: cn };
}

/* -------------------------------------------------------------------------- */
/* 2. Admin Access Gateway (Role + MFA + Optional IP/Shared-Secret Check)     */
/* -------------------------------------------------------------------------- */
export function checkAdminGatewayAccess(params: {
  roles: readonly string[];
  aalLevel: 'aal1' | 'aal2';
  clientIp?: string;
  allowedIps?: readonly string[];
  gatewaySecretHeader?: string;
  expectedGatewaySecret?: string;
}): { allowed: boolean; status: 200 | 401 | 403; reason?: string } {
  const isAdmin = params.roles.includes('admin') || params.roles.includes('principal');
  if (!isAdmin) return { allowed: false, status: 403, reason: 'admin_or_principal_required' };
  if (params.aalLevel !== 'aal2') return { allowed: false, status: 401, reason: 'mfa_aal2_required' };

  if (params.allowedIps && params.allowedIps.length > 0) {
    if (!params.clientIp || !params.allowedIps.includes(params.clientIp)) {
      return { allowed: false, status: 403, reason: 'ip_not_allowlisted' };
    }
  }

  if (params.expectedGatewaySecret) {
    const a = Buffer.from(params.gatewaySecretHeader ?? '', 'utf8');
    const b = Buffer.from(params.expectedGatewaySecret, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return { allowed: false, status: 403, reason: 'invalid_gateway_token' };
    }
  }

  return { allowed: true, status: 200 };
}

/* -------------------------------------------------------------------------- */
/* 3. SSRF & Outgoing Egress Allowlist Gate                                   */
/* -------------------------------------------------------------------------- */
export function assertSafeEgressUrl(rawUrl: string, allowedHosts: readonly string[]): string {
  const check = validateSafeExternalUrl(rawUrl, { allowedHosts, allowHttp: false });
  if (!check.ok || !check.normalizedUrl) {
    throw new Error(`Egress blocked: ${check.reason ?? 'disallowed URL'}`);
  }
  return check.normalizedUrl;
}

/* -------------------------------------------------------------------------- */
/* 4. Priority Background Job Queue (critical > high > normal > low)          */
/* -------------------------------------------------------------------------- */
export type JobPriority = 'critical' | 'high' | 'normal' | 'low';

const PRIORITY_RANK: Record<JobPriority, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export interface PriorityJob<T = unknown> {
  id: string;
  priority: JobPriority;
  type: string;
  payload: T;
  seq: number;
}

export class PriorityJobQueue<T = unknown> {
  private readonly items: PriorityJob<T>[] = [];
  private seqCounter = 0;

  enqueue(job: { id: string; priority: JobPriority; type: string; payload: T }): void {
    this.seqCounter += 1;
    this.items.push({ ...job, seq: this.seqCounter });
    this.items.sort((a, b) => {
      const diff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      return diff !== 0 ? diff : a.seq - b.seq;
    });
  }

  dequeue(): PriorityJob<T> | undefined {
    return this.items.shift();
  }

  size(): number {
    return this.items.length;
  }
}

/* -------------------------------------------------------------------------- */
/* 5. Bounded Event Stream Bus with Sequence Offsets & Replay (SSE Ready)     */
/* -------------------------------------------------------------------------- */
export interface StreamEvent<T = unknown> {
  offset: number;
  topic: string;
  timestamp: string;
  payload: T;
}

export class EventStreamBus<T = unknown> {
  private readonly log: StreamEvent<T>[] = [];
  private readonly listeners = new Set<(ev: StreamEvent<T>) => void>();
  private nextOffset = 1;

  constructor(private readonly maxBufferSize: number = 1000) {}

  publish(topic: string, payload: T): StreamEvent<T> {
    const ev: StreamEvent<T> = {
      offset: this.nextOffset,
      topic,
      timestamp: new Date().toISOString(),
      payload,
    };
    this.nextOffset += 1;
    this.log.push(ev);
    if (this.log.length > this.maxBufferSize) this.log.shift();
    for (const cb of this.listeners) cb(ev);
    return ev;
  }

  subscribe(listener: (ev: StreamEvent<T>) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  replayFrom(lastSeenOffset: number, topic?: string): StreamEvent<T>[] {
    return this.log.filter(
      (ev) => ev.offset > lastSeenOffset && (!topic || ev.topic === topic)
    );
  }
}

export function formatSseEvent<T>(ev: StreamEvent<T>): string {
  return `id: ${ev.offset}\nevent: ${ev.topic}\ndata: ${JSON.stringify(ev.payload)}\n\n`;
}

/* -------------------------------------------------------------------------- */
/* 6. Service Discovery Registry (Health-Aware Round-Robin)                   */
/* -------------------------------------------------------------------------- */
export interface ServiceInstance {
  id: string;
  service: string;
  region: string;
  endpoint: string;
  healthy: boolean;
  lastHeartbeatMs: number;
}

export class ServiceRegistry {
  private readonly instances = new Map<string, ServiceInstance>();
  private readonly cursors = new Map<string, number>();

  constructor(
    private readonly ttlMs: number = 30_000,
    private readonly nowFn: () => number = () => Date.now()
  ) {}

  register(instance: Omit<ServiceInstance, 'lastHeartbeatMs' | 'healthy'>): void {
    this.instances.set(instance.id, {
      ...instance,
      healthy: true,
      lastHeartbeatMs: this.nowFn(),
    });
  }

  heartbeat(instanceId: string, healthy: boolean = true): boolean {
    const inst = this.instances.get(instanceId);
    if (!inst) return false;
    inst.healthy = healthy;
    inst.lastHeartbeatMs = this.nowFn();
    return true;
  }

  resolve(serviceName: string, preferredRegion?: string): ServiceInstance | null {
    const now = this.nowFn();
    const healthy = Array.from(this.instances.values()).filter(
      (i) => i.service === serviceName && i.healthy && now - i.lastHeartbeatMs <= this.ttlMs
    );
    if (healthy.length === 0) return null;

    const candidates = preferredRegion
      ? healthy.filter((i) => i.region === preferredRegion)
      : [];
    const pool = candidates.length > 0 ? candidates : healthy;
    const cursor = this.cursors.get(serviceName) ?? 0;
    const picked = pool[cursor % pool.length];
    this.cursors.set(serviceName, cursor + 1);
    return picked;
  }
}

/* -------------------------------------------------------------------------- */
/* 7. Multi-Region Failover Selector                                          */
/* -------------------------------------------------------------------------- */
export interface RegionEndpoint {
  region: string;
  url: string;
  healthy: boolean;
  latencyMs: number;
}

export function selectHealthyRegion(
  regions: readonly RegionEndpoint[],
  preferred?: string
): RegionEndpoint | null {
  const healthy = regions.filter((r) => r.healthy);
  if (healthy.length === 0) return null;
  if (preferred) {
    const match = healthy.find((r) => r.region === preferred);
    if (match) return match;
  }
  return [...healthy].sort((a, b) => a.latencyMs - b.latencyMs)[0];
}
