# Multi-Region Deployment & Failover Topology

## Current Active Setup (Live)
- **Frontend & Static PWA:** Deployed globally on the **Vercel Edge Network** (multi-region PoPs including `bom1` Mumbai, serving `https://hiet-digital.vercel.app` from the nearest edge node automatically).
- **Database Primary:** Supabase PostgreSQL in `ap-south-1` (Mumbai).

## Scaling to Active-Active / Multi-Region Failover
1. **Vercel Pro / Enterprise Compute Regions:** Add `"regions": ["bom1", "sin1"]` in `vercel.json` once upgraded to Pro/Enterprise so serverless functions execute redundantly across India + Singapore (Hobby restricts custom function compute to a single region).
2. **Supabase Read Replicas (Pro+):** Provision a secondary replica (e.g., `ap-southeast-1` Singapore) and route read queries through `DB_REPLICA_ROUTING_CONTRACT` in `server/gateway/securityHardening.ts`.
3. **Health-Aware Region Selection:** Gateway workers call `selectHealthyRegion()` in `server/gateway/enterprisePlatform.ts` to prefer the lowest-latency healthy region and automatically fail over when health probes turn red.
4. **Automatic Archival (Database Hygiene):** Schedule `SELECT public.archive_old_records(180);` via Supabase `pg_cron` (enable the `pg_cron` extension in Dashboard → Database → Extensions) or a monthly CI job to keep hot tables lean while preserving partitioned history in `attendance_records_archive` and `gate_checkpoint_logs_archive`.
