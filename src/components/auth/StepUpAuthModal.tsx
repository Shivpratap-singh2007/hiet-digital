import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui/Primitives';

interface StepUpAuthModalProps {
  isOpen: boolean;
  actionLabel: string;
  userEmail: string;
  isDemo: boolean;
  verifying: boolean;
  errorMsg: string | null;
  onCancel: () => void;
  onVerify: (password: string, totpCode: string) => void;
}

export const StepUpAuthModal: React.FC<StepUpAuthModalProps> = ({
  isOpen,
  actionLabel,
  userEmail,
  isDemo,
  verifying,
  errorMsg,
  onCancel,
  onVerify,
}) => {
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setTotpCode('');
    }
  }, [isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onVerify(password, totpCode);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title="Confirm Your Identity"
      subtitle="Extra security check required for sensitive changes"
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-start gap-2.5 text-xs">
          <ShieldCheck className="w-4 h-4 text-[#0A192F] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[#090D16]">{actionLabel}</p>
            <p className="text-[11px] text-[#475569] mt-0.5">
              Re-enter password for <span className="font-mono font-semibold">{userEmail}</span>. Verified for 5 minutes.
            </p>
          </div>
        </div>

        <input type="text" name="username" autoComplete="username" value={userEmail} readOnly hidden />

        <div>
          <label htmlFor="stepup-password" className="block text-[11px] font-bold text-[#090D16] mb-1">
            Account Password
          </label>
          <Input
            id="stepup-password"
            name="current-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isDemo ? 'Preview password: Hiet@12345' : 'Enter your password'}
            autoFocus
            required
          />
        </div>

        {!isDemo && (
          <div>
            <label htmlFor="stepup-totp" className="block text-[11px] font-bold text-[#090D16] mb-1">
              6-Digit 2FA Code (only if enabled)
            </label>
            <Input
              id="stepup-totp"
              name="one-time-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="123456"
              className="font-mono tracking-widest"
            />
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#DC2626]">
            {errorMsg}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="outline" onClick={onCancel} disabled={verifying}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={verifying || !password}>
            {verifying ? 'Verifying...' : 'Verify & Continue'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
