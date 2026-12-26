import React, { useEffect, useState } from 'react';
import { Archive, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card } from '@/components/ui/Primitives';

interface AuditRow {
  seq: number;
  action: string;
  target_type: string | null;
  target_id: string | null;
  prev_hash: string;
  row_hash: string;
  created_at: string;
}

interface KpiSnapshot {
  total_students?: number;
  total_departments?: number;
  total_hostels?: number;
  total_notices?: number;
  open_complaints?: number;
  refreshed_at?: string;
}

export const AuditLogViewerCard: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const isLive = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);

  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [kpi, setKpi] = useState<KpiSnapshot | null>(null);
  const [chainStatus, setChainStatus] = useState<{ valid: boolean; checked_rows: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadData = async () => {
    if (!isLive || !supabase) return;
    const [logsRes, kpiRes] = await Promise.all([
      supabase
        .from('audit_logs')
        .select('seq, action, target_type, target_id, prev_hash, row_hash, created_at')
        .order('seq', { ascending: false })
        .limit(12),
      supabase.rpc('get_executive_kpi_snapshot'),
    ]);
    if (!logsRes.error && logsRes.data) setLogs(logsRes.data as AuditRow[]);
    if (!kpiRes.error && kpiRes.data) setKpi(kpiRes.data as KpiSnapshot);
  };

  useEffect(() => {
    void loadData();
  }, [isLive]);

  const handleVerifyChain = async () => {
    if (!isLive || !supabase) {
      pushToast('Live Auth Required', 'Sign in with a live Admin account to verify hash chain.', 'info');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.rpc('verify_audit_log_chain');
    setBusy(false);
    if (error) {
      pushToast('Verification Failed', error.message, 'error');
      return;
    }
    const res = data as { valid: boolean; checked_rows: number };
    setChainStatus(res);
    pushToast(
      res.valid ? 'Audit Chain Intact' : 'Tampering Detected',
      res.valid
        ? `All ${res.checked_rows} SHA-256 chained rows verified.`
        : 'Hash mismatch detected in audit_logs!',
      res.valid ? 'success' : 'error'
    );
  };

  const handleRefreshMvs = async () => {
    if (!isLive || !supabase) return;
    setBusy(true);
    const { error } = await supabase.rpc('refresh_reporting_views');
    setBusy(false);
    if (error) {
      pushToast('Refresh Failed', error.message, 'error');
      return;
    }
    pushToast('Reports Refreshed', 'Materialized views updated concurrently.', 'success');
    await loadData();
  };

  const handleArchiveOld = async () => {
    if (!isLive || !supabase) return;
    setBusy(true);
    const { data, error } = await supabase.rpc('archive_old_records', { p_retention_days: 180 });
    setBusy(false);
    if (error) {
      pushToast('Archive Failed', error.message, 'error');
      return;
    }
    const res = data as { archived_attendance_records?: number; archived_gate_logs?: number };
    pushToast(
      'Archive Complete',
      `Moved ${res.archived_attendance_records ?? 0} attendance + ${res.archived_gate_logs ?? 0} gate records.`,
      'success'
    );
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <Database className="w-4 h-4 text-[#0A192F]" /> Tamper-Proof Audit Log &amp; Reporting Views
          </h3>
          <p className="text-[11px] text-[#475569]">
            SHA-256 append-only <code className="font-mono">audit_logs</code>, materialized KPI snapshots, and 180-day archive job.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {chainStatus && (
            <Badge tone={chainStatus.valid ? 'safe' : 'critical'}>
              {chainStatus.valid ? `Chain Valid (${chainStatus.checked_rows})` : 'Chain Broken'}
            </Badge>
          )}
          <Button type="button" size="sm" variant="primary" disabled={busy || !isLive} onClick={() => void handleVerifyChain()}>
            <ShieldCheck className="w-3.5 h-3.5" /> Verify Chain
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy || !isLive} onClick={() => void handleRefreshMvs()}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Views
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy || !isLive} onClick={() => void handleArchiveOld()}>
            <Archive className="w-3.5 h-3.5" /> Archive &gt;180d
          </Button>
        </div>
      </div>

      {kpi && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          {[
            { label: 'Students', value: kpi.total_students ?? 0 },
            { label: 'Departments', value: kpi.total_departments ?? 0 },
            { label: 'Hostels', value: kpi.total_hostels ?? 0 },
            { label: 'Open Tickets', value: kpi.open_complaints ?? 0 },
          ].map((tile) => (
            <div key={tile.label} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
              <p className="font-mono text-lg font-extrabold text-[#090D16]">{tile.value}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#475569]">{tile.label}</p>
            </div>
          ))}
        </div>
      )}

      {!isLive ? (
        <p className="text-xs text-[#475569]">
          Sign in with your live Principal/Admin account to inspect the SHA-256 audit chain and refresh materialized views.
        </p>
      ) : logs.length === 0 ? (
        <p className="text-xs text-[#475569]">No audit events recorded yet.</p>
      ) : (
        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {logs.map((row) => (
            <div
              key={row.seq}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]"
            >
              <div className="min-w-0">
                <p className="font-bold text-[#090D16]">
                  <span className="font-mono text-[#172A46] mr-1.5">#{row.seq}</span>
                  {row.action}
                </p>
                <p className="font-mono text-[10px] text-[#475569] truncate">
                  hash: {row.row_hash.slice(0, 14)}… ← prev: {row.prev_hash.slice(0, 10)}…
                </p>
              </div>
              <span className="font-mono text-[10px] text-[#475569]">
                {new Date(row.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};
