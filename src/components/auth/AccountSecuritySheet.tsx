import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { evaluatePasswordStrength } from '@/pages/ResetPasswordPage';
import {
  detectClientDeviceInfo,
  formatAuthError,
  formatRelativeActiveTime,
  getOrCreateDeviceToken,
  listActiveDeviceSessions,
  revokeAllDeviceSessions,
  revokeDeviceSessionById,
  revokeOtherDeviceSessions,
  type DeviceSessionRecord,
} from '@/services/sessionTracker';
import { BottomSheetDrawer } from '@/components/reels/BottomSheetDrawer';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, Input } from '@/components/ui/Primitives';

interface AccountSecuritySheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountSecuritySheet: React.FC<AccountSecuritySheetProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { pushToast } = useToast();

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [signOutOthersAfterSave, setSignOutOthersAfterSave] = useState(true);

  // Active Devices State
  const [sessions, setSessions] = useState<DeviceSessionRecord[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const isLive = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);
  const currentToken = getOrCreateDeviceToken();
  const strength = evaluatePasswordStrength(newPassword);
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;

  const loadDevices = useCallback(async () => {
    if (!user) return;
    if (!isLive) {
      const info = detectClientDeviceInfo();
      setSessions([
        {
          id: 'preview-current',
          user_id: user.id,
          device_token: info.device_token,
          device_name: info.device_name,
          device_type: info.device_type,
          browser: info.browser,
          os: info.os,
          last_active_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
          is_revoked: false,
          revoked_at: null,
        },
      ]);
      setDeviceError(null);
      return;
    }

    setLoadingDevices(true);
    setDeviceError(null);
    const res = await listActiveDeviceSessions(user.id);
    setLoadingDevices(false);
    if (res.error) {
      setDeviceError(res.error);
      return;
    }
    setSessions(res.sessions);
  }, [isLive, user]);

  useEffect(() => {
    if (isOpen) {
      void loadDevices();
    }
  }, [isOpen, loadDevices]);

  const handleSavePassword = async (): Promise<SaveResult> => {
    if (!user) return { ok: false, error: 'Please sign in again.' };
    if (!currentPassword) {
      return { ok: false, error: 'Please enter your current password.' };
    }
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters.' };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, error: 'New password and confirm password do not match.' };
    }
    if (!isLive || !supabase) {
      return {
        ok: false,
        error: 'Preview accounts cannot change passwords. Sign in with your live college email.',
      };
    }

    // 1. Verify current password first
    const verifyRes = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (verifyRes.error) {
      return { ok: false, error: 'Current password is incorrect. Please check and retry.' };
    }

    // 2. Update password
    const updateRes = await supabase.auth.updateUser({ password: newPassword });
    if (updateRes.error) {
      return { ok: false, error: formatAuthError(updateRes.error.message) };
    }

    // 3. Optionally sign out all other active devices
    if (signOutOthersAfterSave) {
      await revokeOtherDeviceSessions(user.id);
      await loadDevices();
    }

    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    return { ok: true, message: 'Password Saved' };
  };

  const handleLogOutDevice = async (row: DeviceSessionRecord) => {
    if (!user || !isLive) {
      pushToast('Preview Mode', 'Sign in with a live college account to revoke remote sessions.', 'info');
      return;
    }
    setBusyAction(row.id);
    const res = await revokeDeviceSessionById(row.id, user.id);
    setBusyAction(null);
    if (!res.ok) {
      pushToast('Could Not Log Out Device', res.error ?? 'Please try again.', 'error');
      return;
    }
    setSessions((prev) => prev.filter((s) => s.id !== row.id));
    pushToast('Device logged out ✓', `${row.device_name} will be signed out.`, 'success');
  };

  const handleLogOutOthers = async () => {
    if (!user || !isLive) {
      pushToast('Preview Mode', 'Live login is required to sign out other devices.', 'info');
      return;
    }
    setBusyAction('others');
    const res = await revokeOtherDeviceSessions(user.id);
    setBusyAction(null);
    if (!res.ok) {
      pushToast('Action Failed', res.error ?? 'Please retry.', 'error');
      return;
    }
    pushToast('Other Devices Logged Out ✓', 'Only this device remains active.', 'success');
    await loadDevices();
  };

  const handleLogOutEverywhere = async () => {
    if (!user) return;
    setBusyAction('all');
    if (isLive) {
      await revokeAllDeviceSessions(user.id);
    }
    await logout();
    setBusyAction(null);
    onClose();
    navigate('/login', { replace: true });
  };

  const otherDevicesCount = sessions.filter((s) => s.device_token !== currentToken).length;
  const activeCountLabel = `Logged in on ${sessions.length} ${sessions.length === 1 ? 'Device' : 'Devices'}`;

  return (
    <BottomSheetDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Account & Security"
      subtitle={user ? `${user.fullName} • ${user.email}` : 'Password & active device sessions'}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Section A: Change Password */}
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0A192F]" />
              <h3 className="text-sm font-extrabold text-[#090D16]">Change Password</h3>
            </div>
            {!isLive && <Badge tone="pending">Preview Account</Badge>}
          </div>

          <input
            type="text"
            name="username"
            autoComplete="username"
            value={user?.email ?? ''}
            readOnly
            hidden
          />

          <div className="space-y-3">
            <div>
              <label htmlFor="sec-current-pw" className="block text-[11px] font-bold text-[#090D16] mb-1">
                Current Password
              </label>
              <div className="relative">
                <Input
                  id="sec-current-pw"
                  name="current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] p-1"
                  aria-label="Toggle current password visibility"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="sec-new-pw" className="block text-[11px] font-bold text-[#090D16] mb-1">
                  New Password (min 8 characters)
                </label>
                <div className="relative">
                  <Input
                    id="sec-new-pw"
                    name="new-password"
                    type={showNew ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] p-1"
                    aria-label="Toggle new password visibility"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {newPassword.length > 0 && (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-[#475569]">Strength</span>
                      <Badge tone={strength.tone}>{strength.label}</Badge>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full w-full rounded-full origin-left transition-transform duration-200 ease-out ${strength.barColor}`}
                        style={{ transform: `scaleX(${strength.score})` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="sec-confirm-pw" className="block text-[11px] font-bold text-[#090D16] mb-1">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Input
                    id="sec-confirm-pw"
                    name="confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] p-1"
                    aria-label="Toggle confirm password visibility"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p className={`mt-1.5 text-[11px] font-semibold flex items-center gap-1 ${passwordsMatch ? 'text-[#059669]' : 'text-[#DC2626]'}`}>
                    {passwordsMatch ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Passwords match
                      </>
                    ) : (
                      'Passwords do not match'
                    )}
                  </p>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-bold text-[#090D16] cursor-pointer">
              <input
                type="checkbox"
                checked={signOutOthersAfterSave}
                onChange={(e) => setSignOutOthersAfterSave(e.target.checked)}
              />
              <span>Log out of all other devices after saving</span>
            </label>

            <SaveActionBar
              guardKey="account-change-password"
              label="Save New Password"
              isDirty={Boolean(currentPassword || newPassword || confirmPassword)}
              disabled={!currentPassword || newPassword.length < 8 || !passwordsMatch}
              isPreviewMode={!isLive}
              onSave={handleSavePassword}
            />
          </div>
        </Card>

        {/* Section B: Active Devices & Remote Logout */}
        <Card className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <ShieldCheck className="w-4 h-4 text-[#0A192F]" />
                <h3 className="text-sm font-extrabold text-[#090D16]">Active Devices &amp; Sessions</h3>
                <Badge tone="navy">{activeCountLabel}</Badge>
              </div>
              <p className="text-[11px] text-[#475569]">
                If you spot an unfamiliar phone or computer, log it out immediately.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadDevices()}
              disabled={loadingDevices}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDevices ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
          </div>

          {deviceError && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
              {deviceError}
            </p>
          )}

          {sessions.length === 0 ? (
            <p className="text-xs text-[#475569] py-3 text-center">
              {loadingDevices ? 'Loading active devices...' : 'No active devices recorded yet.'}
            </p>
          ) : (
            <div className="space-y-2.5">
              {sessions.map((row) => {
                const isCurrent = row.device_token === currentToken;
                const Icon =
                  row.device_type === 'mobile'
                    ? Smartphone
                    : row.device_type === 'tablet'
                    ? Tablet
                    : Laptop;
                const loginDateLabel = new Date(row.created_at).toLocaleDateString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                });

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
                          <p className="text-xs font-extrabold text-[#090D16] truncate">
                            {row.device_name}
                          </p>
                          {isCurrent && <Badge tone="safe">This Device</Badge>}
                        </div>
                        <p className="font-mono text-[10px] text-[#475569] mt-0.5">
                          {formatRelativeActiveTime(row.last_active_at)} • Signed in {loginDateLabel}
                        </p>
                      </div>
                    </div>

                    {!isCurrent && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busyAction === row.id}
                        onClick={() => void handleLogOutDevice(row)}
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{busyAction === row.id ? 'Logging out...' : 'Log Out'}</span>
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[#E2E8F0]">
            <Button
              type="button"
              variant="primary"
              className="flex-1"
              disabled={busyAction !== null || otherDevicesCount === 0}
              onClick={() => void handleLogOutOthers()}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'others'
                  ? 'Logging out others...'
                  : 'Log Out of All Other Devices'}
              </span>
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={busyAction !== null}
              onClick={() => void handleLogOutEverywhere()}
            >
              <span>{busyAction === 'all' ? 'Signing out...' : 'Log Out Everywhere'}</span>
            </Button>
          </div>
        </Card>
      </div>
    </BottomSheetDrawer>
  );
};
