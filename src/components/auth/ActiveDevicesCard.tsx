import React, { useEffect, useState } from 'react';
import { Laptop, LogOut, RefreshCw, Smartphone, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { getOrCreateDeviceId } from '@/lib/deviceId';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, EmptyState } from '@/components/ui/Primitives';

interface DeviceRow {
  id: string;
  device_id: string;
  device_label: string;
  last_active_at: string;
  is_revoked: boolean;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Campus Browser';
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua)
    ? 'iOS'
    : /Windows/i.test(ua)
    ? 'Windows'
    : /Mac/i.test(ua)
    ? 'macOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Device';
  const browser = /Edg/i.test(ua)
    ? 'Edge'
    : /Chrome/i.test(ua)
    ? 'Chrome'
    : /Firefox/i.test(ua)
    ? 'Firefox'
    : /Safari/i.test(ua)
    ? 'Safari'
    : 'Browser';
  return `${browser} on ${os}`;
}

export const ActiveDevicesCard: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [busy, setBusy] = useState(false);

  const isLive = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);
  const currentDeviceId = getOrCreateDeviceId();

  const loadDevices = async () => {
    if (!isLive || !supabase || !user) {
      setDevices([
        {
          id: 'local-current',
          device_id: currentDeviceId,
          device_label: detectDeviceLabel(),
          last_active_at: new Date().toISOString(),
          is_revoked: false,
        },
      ]);
      return;
    }

    const { data, error } = await supabase
      .from('user_devices')
      .select('id, device_id, device_label, last_active_at, is_revoked')
      .eq('user_id', user.id)
      .eq('is_revoked', false)
      .order('last_active_at', { ascending: false });

    if (!error && data) {
      setDevices(data as DeviceRow[]);
    }
  };

  useEffect(() => {
    void loadDevices();
  }, [isLive, user?.id]);

  const handleRevokeOne = async (row: DeviceRow) => {
    if (!isLive || !supabase || !user) {
      pushToast('Demo Preview', 'Sign in with a live college account to revoke remote sessions.', 'info');
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from('user_devices')
      .update({ is_revoked: true })
      .eq('id', row.id)
      .eq('user_id', user.id);
    setBusy(false);
    if (error) {
      pushToast('Revoke Failed', error.message, 'error');
      return;
    }
    pushToast('Device Revoked', `${row.device_label} marked revoked.`, 'success');
    await loadDevices();
  };

  const handleSignOutOthers = async () => {
    if (!isLive || !supabase || !user) {
      pushToast('Demo Preview', 'Live college sign-in is required to sign out other devices.', 'info');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signOut({ scope: 'others' });
    await supabase
      .from('user_devices')
      .update({ is_revoked: true })
      .eq('user_id', user.id)
      .neq('device_id', currentDeviceId);
    setBusy(false);

    if (error) {
      pushToast('Sign-Out Failed', error.message, 'error');
      return;
    }
    pushToast('Other Devices Signed Out', 'Only this browser remains active.', 'success');
    await loadDevices();
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0A192F]" /> Logged-In Devices &amp; Sessions
          </h3>
          <p className="text-[11px] text-[#475569]">
            Review active browsers and immediately sign out unrecognized devices.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void loadDevices()} disabled={busy}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </Button>
          <Button type="button" size="sm" variant="danger" onClick={() => void handleSignOutOthers()} disabled={busy}>
            <LogOut className="w-3.5 h-3.5" /> Sign Out Others
          </Button>
        </div>
      </div>

      {devices.length === 0 ? (
        <EmptyState
          title="No active device records"
          description="Your current session will appear here after signing in with live college credentials."
        />
      ) : (
        <div className="space-y-2">
          {devices.map((row) => {
            const isCurrent = row.device_id === currentDeviceId;
            const isMobile = /Android|iOS/i.test(row.device_label);
            const Icon = isMobile ? Smartphone : Laptop;
            return (
              <div
                key={row.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] text-[#0A192F] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-extrabold text-[#090D16]">{row.device_label}</p>
                      {isCurrent && <Badge tone="safe">This Device</Badge>}
                    </div>
                    <p className="font-mono text-[10px] text-[#475569] truncate">
                      ID: {row.device_id.slice(0, 14)}… • Last seen:{' '}
                      {new Date(row.last_active_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </p>
                  </div>
                </div>
                {!isCurrent && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleRevokeOne(row)}
                  >
                    Revoke
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};
