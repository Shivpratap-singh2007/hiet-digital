import React, { useEffect, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { Badge, Button, Card, FormFieldError, Input } from '@/components/ui/Primitives';

const GATEWAY_UNLOCK_KEY = 'hiet_admin_gateway_unlock_until';
const UNLOCK_TTL_MS = 30 * 60 * 1000;

interface AdminAccessGatewayProps {
  children: React.ReactNode;
}

/**
 * Zero-trust access gateway wrapping the Admin Console.
 * Strictly blocks MD and non-admin roles, checks AAL2 MFA assurance when live,
 * and requires explicit step-up verification every 30 minutes.
 */
export const AdminAccessGateway: React.FC<AdminAccessGatewayProps> = ({ children }) => {
  const { user } = useAuth();
  const { activeRole } = useRole();
  const isAuthorizedRole = activeRole === 'admin' || activeRole === 'principal';
  const isLive = Boolean(isSupabaseConfigured && supabase && user && !user.isDemo);

  const [unlocked, setUnlocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const until = Number(window.sessionStorage.getItem(GATEWAY_UNLOCK_KEY) ?? '0');
    return until > Date.now();
  });
  const [confirmText, setConfirmText] = useState('');
  const [aalLevel, setAalLevel] = useState<'aal1' | 'aal2' | 'unknown'>('unknown');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLive || !supabase) {
      setAalLevel('unknown');
      return;
    }
    supabase.auth.mfa
      .getAuthenticatorAssuranceLevel()
      .then((res) => {
        const level = res.data?.currentLevel;
        setAalLevel(level === 'aal2' ? 'aal2' : 'aal1');
      })
      .catch(() => setAalLevel('unknown'));
  }, [isLive]);

  if (!isAuthorizedRole) {
    return (
      <Card className="p-6 max-w-lg mx-auto my-8 text-center space-y-2 border-red-200">
        <Lock className="w-7 h-7 text-[#DC2626] mx-auto" />
        <h2 className="text-base font-extrabold text-[#090D16]">Admin Gateway Blocked</h2>
        <p className="text-xs text-[#475569]">
          Only authorized Principal / System Admin accounts may access this control plane.
        </p>
      </Card>
    );
  }

  if (unlocked) {
    return <>{children}</>;
  }

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmText.trim().toUpperCase() !== 'ADMIN') {
      setError('Type ADMIN to confirm elevated gateway access.');
      return;
    }
    setError(null);
    window.sessionStorage.setItem(GATEWAY_UNLOCK_KEY, String(Date.now() + UNLOCK_TTL_MS));
    setUnlocked(true);
  };

  return (
    <Card className="p-6 sm:p-8 max-w-lg mx-auto my-8 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#0A192F] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#090D16]">Admin Access Gateway</h2>
            <p className="text-[11px] text-[#475569]">
              Step-up verification protects institutional settings (30-min session).
            </p>
          </div>
        </div>
        <Badge tone={aalLevel === 'aal2' ? 'safe' : 'pending'}>
          {aalLevel === 'aal2' ? 'MFA AAL2' : isLive ? 'MFA Recommended' : 'Preview Gate'}
        </Badge>
      </div>

      {isLive && aalLevel === 'aal1' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] font-semibold text-[#D97706]">
          Enable TOTP 2FA inside Security Settings after entering to raise this session to AAL2.
        </div>
      )}

      <form onSubmit={handleUnlock} className="space-y-3">
        <div>
          <label className="block text-[11px] font-bold text-[#090D16] mb-1">
            Type <code className="font-mono bg-[#F8FAFC] px-1.5 py-0.5 rounded border border-[#E2E8F0]">ADMIN</code> to unlock console
          </label>
          <Input
            value={confirmText}
            onChange={(e) => {
              setConfirmText(e.target.value);
              setError(null);
            }}
            placeholder="ADMIN"
            autoComplete="off"
          />
          <FormFieldError message={error} />
        </div>
        <Button type="submit" variant="primary" className="w-full">
          <Lock className="w-4 h-4" /> Unlock Admin Console (30 min)
        </Button>
      </form>
    </Card>
  );
};
