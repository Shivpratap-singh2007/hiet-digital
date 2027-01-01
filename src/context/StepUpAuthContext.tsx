import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { StepUpAuthModal } from '@/components/auth/StepUpAuthModal';

const STEP_UP_TTL_MS = 5 * 60 * 1000;
const STEP_UP_SESSION_KEY = 'hiet_step_up_verified_at';

interface StepUpRequest {
  actionLabel: string;
  resolve: (verified: boolean) => void;
}

interface StepUpAuthContextValue {
  /** Ensures recent re-verification (5 min window) before running privileged actions. */
  ensureStepUp: (actionLabel: string) => Promise<boolean>;
  isRecentlyVerified: () => boolean;
  clearStepUpWindow: () => void;
}

const StepUpAuthContext = createContext<StepUpAuthContextValue | null>(null);

export const StepUpAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const verifiedAtRef = useRef<number>(0);
  const [pending, setPending] = useState<StepUpRequest | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const readLastVerifiedAt = useCallback((): number => {
    if (verifiedAtRef.current > 0) return verifiedAtRef.current;
    if (typeof window !== 'undefined') {
      const raw = Number(window.sessionStorage.getItem(STEP_UP_SESSION_KEY) ?? '0');
      if (Number.isFinite(raw) && raw > 0) {
        verifiedAtRef.current = raw;
        return raw;
      }
    }
    return 0;
  }, []);

  const isRecentlyVerified = useCallback((): boolean => {
    const last = readLastVerifiedAt();
    return last > 0 && Date.now() - last < STEP_UP_TTL_MS;
  }, [readLastVerifiedAt]);

  const markVerified = useCallback(() => {
    const now = Date.now();
    verifiedAtRef.current = now;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(STEP_UP_SESSION_KEY, String(now));
      } catch {
        // Ignore sessionStorage restrictions
      }
    }
  }, []);

  const clearStepUpWindow = useCallback(() => {
    verifiedAtRef.current = 0;
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(STEP_UP_SESSION_KEY);
      } catch {
        // Ignore
      }
    }
  }, []);

  const ensureStepUp = useCallback(
    (actionLabel: string): Promise<boolean> => {
      if (isRecentlyVerified()) {
        return Promise.resolve(true);
      }
      setErrorMsg(null);
      return new Promise<boolean>((resolve) => {
        setPending({ actionLabel, resolve });
      });
    },
    [isRecentlyVerified]
  );

  const handleClose = useCallback(() => {
    setErrorMsg(null);
    setVerifying(false);
    setPending((prev) => {
      prev?.resolve(false);
      return null;
    });
  }, []);

  const handleConfirm = useCallback(
    async (password: string, totpCode: string) => {
      if (!user) {
        setErrorMsg('Please sign in again before confirming this action.');
        return;
      }
      if (!password) {
        setErrorMsg('Enter your account password to continue.');
        return;
      }

      setVerifying(true);
      setErrorMsg(null);
      try {
        if (!user.isDemo && isSupabaseConfigured && supabase) {
          const { error } = await supabase.auth.signInWithPassword({
            email: user.email,
            password,
          });
          if (error) {
            setErrorMsg('Verification failed. Check your password and try again.');
            setVerifying(false);
            return;
          }

          const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => null);
          if (aal?.data?.nextLevel === 'aal2') {
            const factorsRes = await supabase.auth.mfa.listFactors().catch(() => null);
            const totp = factorsRes?.data?.totp?.find((f) => f.status === 'verified');
            if (totp) {
              const clean = totpCode.replace(/\s+/g, '');
              if (!/^\d{6}$/.test(clean)) {
                setErrorMsg('Enter the 6-digit code from your authenticator app.');
                setVerifying(false);
                return;
              }
              const ch = await supabase.auth.mfa.challenge({ factorId: totp.id });
              if (ch.error) {
                setErrorMsg('Unable to start two-factor verification.');
                setVerifying(false);
                return;
              }
              const vf = await supabase.auth.mfa.verify({
                factorId: totp.id,
                challengeId: ch.data.id,
                code: clean,
              });
              if (vf.error) {
                setErrorMsg('Invalid 6-digit authenticator code.');
                setVerifying(false);
                return;
              }
            }
          }
        } else {
          if (password !== 'Hiet@12345' && password !== 'demo') {
            setErrorMsg('Incorrect preview password. Use Hiet@12345 to confirm.');
            setVerifying(false);
            return;
          }
        }

        markVerified();
        setVerifying(false);
        setPending((prev) => {
          prev?.resolve(true);
          return null;
        });
      } catch {
        setErrorMsg('Unable to verify your identity right now. Please try again.');
        setVerifying(false);
      }
    },
    [markVerified, user]
  );

  return (
    <StepUpAuthContext.Provider value={{ ensureStepUp, isRecentlyVerified, clearStepUpWindow }}>
      {children}
      <StepUpAuthModal
        isOpen={Boolean(pending)}
        actionLabel={pending?.actionLabel ?? ''}
        userEmail={user?.email ?? ''}
        isDemo={Boolean(user?.isDemo)}
        verifying={verifying}
        errorMsg={errorMsg}
        onCancel={handleClose}
        onVerify={(pw, code) => void handleConfirm(pw, code)}
      />
    </StepUpAuthContext.Provider>
  );
};

export function useStepUpAuth(): StepUpAuthContextValue {
  const ctx = useContext(StepUpAuthContext);
  if (!ctx) throw new Error('useStepUpAuth must be used inside StepUpAuthProvider');
  return ctx;
}
