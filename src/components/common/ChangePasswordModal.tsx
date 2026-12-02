import React, { useState } from 'react';
import { KeyRound, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PasswordInput, PasswordRules } from '../auth/PasswordInput';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Alert, AlertDescription } from '../ui/alert';

export const ChangePasswordModal: React.FC = () => {
  const { changePassword, user, role } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Institutional Security Policy: Student passwords are managed by College IT administration.
  if (role === 'student' || user?.role === 'student') {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await changePassword(newPassword);
    setLoading(false);
    if (!res.success) {
      setError(res.error || 'Failed to update password');
    }
  };

  return (
    <Dialog open={true}>
      <DialogContent
        hideCloseButton
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        className="max-w-md p-6 sm:p-8"
      >
        <DialogHeader>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mb-3 shadow-2xs">
            <KeyRound className="w-6 h-6" />
          </div>
          <DialogTitle className="text-xl">Mandatory Password Change</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Welcome to HIET Portal,{' '}
            <span className="font-bold text-[#0f2942]">{user?.name}</span>! For your security on first login, please set a new private password.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <ShieldAlert className="w-4 h-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <PasswordInput
            id="new-password"
            label="New Password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            autoComplete="new-password"
            required
          />

          <PasswordInput
            id="confirm-password"
            label="Confirm New Password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            autoComplete="new-password"
            required
          />

          <PasswordRules />

          <Button
            type="submit"
            disabled={loading}
            size="lg"
            className="w-full"
          >
            {loading ? 'Updating...' : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Update Password &amp; Continue</span>
              </>
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
