import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ShieldCheck, ShieldOff, KeyRound } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button, Card, FormFieldError, Input } from '@/components/ui/Primitives';

interface EnrolledFactor {
  id: string;
  status: string;
  friendlyName?: string;
}

export const TwoFactorSetupCard: React.FC = () => {
  const { user } = useAuth();
  const { pushToast } = useToast();

  const [factors, setFactors] = useState<EnrolledFactor[]>([]);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [secretText, setSecretText] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isLiveUser = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);

  const loadFactors = async () => {
    if (!isLiveUser || !supabase) return;
    const { data } = await supabase.auth.mfa.listFactors();
    const list = (data?.totp ?? []).map((f) => ({
      id: f.id,
      status: f.status,
      friendlyName: f.friendly_name,
    }));
    setFactors(list);
  };

  useEffect(() => {
    void loadFactors();
  }, [isLiveUser]);

  const handleEnroll = async () => {
    if (!supabase) return;
    setBusy(true);
    setFieldError(null);
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `HIET Campus (${user?.email ?? 'Account'})`,
    });
    setBusy(false);

    if (error || !data) {
      pushToast('2FA Setup Failed', error?.message ?? 'Could not initialize TOTP factor.', 'error');
      return;
    }

    setEnrollingId(data.id);
    setSecretText(data.totp.secret);
    const url = await QRCode.toDataURL(data.totp.uri, {
      width: 200,
      margin: 2,
      color: { dark: '#090D16', light: '#FFFFFF' },
    }).catch(() => '');
    setQrDataUrl(url);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !enrollingId) return;
    const clean = otpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(clean)) {
      setFieldError('Enter the exact 6-digit code from your authenticator app.');
      return;
    }

    setBusy(true);
    setFieldError(null);
    const challenge = await supabase.auth.mfa.challenge({ factorId: enrollingId });
    if (challenge.error) {
      setBusy(false);
      setFieldError(challenge.error.message);
      return;
    }

    const verify = await supabase.auth.mfa.verify({
      factorId: enrollingId,
      challengeId: challenge.data.id,
      code: clean,
    });
    setBusy(false);

    if (verify.error) {
      setFieldError(verify.error.message);
      return;
    }

    setEnrollingId(null);
    setQrDataUrl('');
    setSecretText('');
    setOtpCode('');
    pushToast('Two-Factor Login Enabled', 'Authenticator app verification is now active.', 'success');
    await loadFactors();
  };

  const handleDisable = async (factorId: string) => {
    if (!supabase) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId });
    setBusy(false);
    if (error) {
      pushToast('Disable Failed', error.message, 'error');
      return;
    }
    pushToast('2FA Removed', 'Authenticator factor removed from your account.', 'info');
    await loadFactors();
  };

  const verifiedFactor = factors.find((f) => f.status === 'verified');

  return (
    <Card className="p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#090D16] flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-[#0A192F]" /> Two-Factor Authentication (TOTP 2FA)
          </h3>
          <p className="text-[11px] text-[#475569]">
            Protect your account with Google Authenticator, Authy, or 1Password
          </p>
        </div>
        <Badge tone={verifiedFactor ? 'safe' : 'pending'}>
          {verifiedFactor ? '2FA Active' : isLiveUser ? 'Not Enabled' : 'Live Auth Required'}
        </Badge>
      </div>

      {!isLiveUser ? (
        <p className="text-xs text-[#475569]">
          Sign in with your live college email &amp; password (Supabase Auth) to enroll a TOTP authenticator app.
        </p>
      ) : verifiedFactor ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
          <div className="flex items-center gap-2 text-[#059669] font-bold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{verifiedFactor.friendlyName ?? 'Authenticator App'} verified and protecting sign-ins.</span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void handleDisable(verifiedFactor.id)}
          >
            <ShieldOff className="w-3.5 h-3.5" /> Disable 2FA
          </Button>
        </div>
      ) : enrollingId ? (
        <form onSubmit={handleVerify} className="space-y-3">
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            {qrDataUrl && (
              <img src={qrDataUrl} alt="2FA TOTP QR code" className="keep-light w-36 h-36 rounded-xl bg-white p-1.5 border border-[#E2E8F0]" />
            )}
            <div className="space-y-2 text-xs">
              <p className="font-bold text-[#090D16]">1. Scan this QR in your Authenticator App</p>
              <p className="text-[#475569]">Or enter manual setup key:</p>
              <code className="block font-mono text-[11px] bg-white border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 break-all text-[#090D16]">
                {secretText}
              </code>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#090D16] mb-1">2. Enter 6-digit verification code</label>
            <Input
              value={otpCode}
              onChange={(e) => {
                setOtpCode(e.target.value);
                setFieldError(null);
              }}
              placeholder="123456"
              inputMode="numeric"
              maxLength={6}
              className="font-mono tracking-widest max-w-xs"
              aria-invalid={Boolean(fieldError)}
            />
            <FormFieldError message={fieldError} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={busy}>
              Verify &amp; Enable 2FA
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEnrollingId(null);
                setFieldError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button type="button" variant="primary" disabled={busy} onClick={() => void handleEnroll()}>
          <ShieldCheck className="w-4 h-4" /> Set Up Authenticator App (2FA)
        </Button>
      )}
    </Card>
  );
};
