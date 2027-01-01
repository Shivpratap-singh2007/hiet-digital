import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { APP_META } from '@/config/constants';
import { formatAuthError } from '@/services/sessionTracker';
import { SaveActionBar, type SaveResult } from '@/components/ui/SaveActionBar';
import { Badge, Button, Card, Input } from '@/components/ui/Primitives';

export function evaluatePasswordStrength(pw: string): {
  label: 'Weak' | 'Medium' | 'Strong';
  score: number;
  tone: 'critical' | 'pending' | 'safe';
  barColor: string;
} {
  let pts = 0;
  if (pw.length >= 8) pts += 1;
  if (pw.length >= 12) pts += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) pts += 1;
  if (/\d/.test(pw)) pts += 1;
  if (/[^A-Za-z0-9]/.test(pw)) pts += 1;

  if (pts >= 4 && pw.length >= 8) {
    return { label: 'Strong', score: 1, tone: 'safe', barColor: 'bg-[#059669]' };
  }
  if (pts >= 2 && pw.length >= 8) {
    return { label: 'Medium', score: 0.66, tone: 'pending', barColor: 'bg-[#D97706]' };
  }
  return { label: 'Weak', score: pw ? 0.33 : 0, tone: 'critical', barColor: 'bg-[#DC2626]' };
}

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [completed, setCompleted] = useState(false);

  const strength = evaluatePasswordStrength(newPassword);
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;
  const canSave = newPassword.length >= 8 && passwordsMatch;

  const handleSavePassword = async (): Promise<SaveResult> => {
    if (newPassword.length < 8) {
      return { ok: false, error: 'New password must be at least 8 characters long.' };
    }
    if (newPassword !== confirmPassword) {
      return { ok: false, error: 'New password and confirm password do not match.' };
    }
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, error: 'Password reset requires a live backend connection.' };
    }
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return {
        ok: false,
        error: 'Reset link has expired or is invalid. Request a new password reset email from Sign In.',
      };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, error: formatAuthError(error.message) };
    }
    setCompleted(true);
    setNewPassword('');
    setConfirmPassword('');
    return { ok: true, message: 'Password Saved' };
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090B10] flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-[#E2E8F0] pb-4">
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] text-white flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-extrabold text-[#090D16]">Set a New Password</h1>
            <p className="text-[11px] text-[#475569]">{APP_META.name}</p>
          </div>
        </div>

        {completed ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-[#090D16]">Your password has been updated.</p>
                <p className="text-[#475569] mt-0.5">
                  You can now sign in with your new password across your devices.
                </p>
              </div>
            </div>
            <Button type="button" variant="primary" className="w-full" onClick={() => navigate('/login', { replace: true })}>
              Continue to Sign In
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label htmlFor="reset-new-pw" className="block text-[11px] font-bold text-[#090D16] mb-1">
                New Password (min 8 characters)
              </label>
              <div className="relative">
                <Input
                  id="reset-new-pw"
                  name="new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter a strong new password"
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
                    <span className="font-semibold text-[#475569]">Password strength</span>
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
              <label htmlFor="reset-confirm-pw" className="block text-[11px] font-bold text-[#090D16] mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Input
                  id="reset-confirm-pw"
                  name="confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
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
              {confirmPassword.length > 0 && !passwordsMatch && (
                <p className="mt-1 text-[11px] font-semibold text-[#DC2626]">
                  Passwords do not match yet.
                </p>
              )}
            </div>

            <SaveActionBar
              label="Save New Password"
              isDirty={Boolean(newPassword || confirmPassword)}
              disabled={!canSave}
              onSave={handleSavePassword}
            />
          </div>
        )}

        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172A46] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
      </Card>
    </div>
  );
};

export default ResetPasswordPage;
