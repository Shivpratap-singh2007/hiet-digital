import React, { useState, useEffect } from 'react';
import {
  LogIn,
  User,
  AlertCircle,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatAuthError } from '../../lib/authErrors';
import { PasswordInput } from './PasswordInput';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Alert, AlertDescription } from '../ui/alert';
import { Separator } from '../ui/separator';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onOpenStudentRegister: () => void;
  onOpenTeacherRegister: () => void;
  initialRole?: string;
}

export const LoginModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSuccess,
  onOpenStudentRegister,
  onOpenTeacherRegister
}) => {
  const { login, resendVerificationEmail } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  // Email verification cooldown & resend states
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<{ message: string; isError: boolean } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setIdentifier('');
      setPassword('');
      setResendStatus(null);
      setShowForgotPassword(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const cleanId = identifier.trim();
    if (!cleanId) {
      setError('Please enter your University Roll No, Faculty ID, or College Email.');
      return;
    }
    if (!password) {
      setError('Please enter your account password.');
      return;
    }

    setError('');
    setResendStatus(null);
    setLoading(true);

    try {
      const res = await login(cleanId, password);
      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError(res.error || 'Authentication failed. Please verify your credentials.');
      }
    } catch (err: unknown) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    const cleanId = identifier.trim();
    if (!cleanId) {
      setResendStatus({
        message: 'Please enter your roll number, faculty ID, or email above first.',
        isError: true
      });
      return;
    }
    setResending(true);
    setResendStatus(null);
    try {
      const res = await resendVerificationEmail(cleanId);
      if (res.success) {
        setCooldown(60);
        setResendStatus({
          message: 'A fresh verification email has been dispatched. Please check your inbox.',
          isError: false
        });
      } else {
        setResendStatus({
          message: res.error || 'Failed to resend verification email.',
          isError: true
        });
      }
    } catch (err: unknown) {
      setResendStatus({
        message: formatAuthError(err),
        isError: true
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-md p-0 overflow-hidden max-h-[94vh] flex flex-col gap-0">
        {/* Institutional Header Banner */}
        <DialogHeader className="pt-6 pb-4 px-6 border-b border-slate-100 flex flex-col items-center text-center bg-slate-50/70 shrink-0 space-y-0">
          <div className="w-14 h-14 rounded-2xl bg-white p-1.5 border border-slate-200 flex items-center justify-center shadow-xs mb-3">
            {!logoError ? (
              <img
                src="/images/hiet_crest.png"
                alt="HIET Crest"
                onError={() => setLogoError(true)}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-full h-full rounded-xl bg-[#0f2942] flex items-center justify-center text-white font-extrabold text-base">
                H
              </div>
            )}
          </div>

          <p className="font-display font-extrabold text-[#0f2942] text-sm tracking-tight leading-tight">
            HIET GROUP OF INSTITUTIONS
          </p>
          <p className="text-[11px] text-slate-500 font-medium mt-0.5">
            Vidyanagar, Shahpur, Distt. Kangra (H.P.)
          </p>

          <Separator className="w-12 my-3 bg-slate-200" />

          <DialogTitle className="text-xl text-slate-900">Sign In</DialogTitle>
          <DialogDescription className="mt-0.5">
            Access your verified HIET Digital Campus account
          </DialogDescription>
        </DialogHeader>

        {/* Form Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <Alert variant="destructive" className="space-y-2">
              <AlertCircle className="w-4 h-4" />
              <AlertDescription className="space-y-2">
                <p>{error}</p>
                {(error.toLowerCase().includes('not yet activated') ||
                  error.toLowerCase().includes('not been activated yet') ||
                  error.toLowerCase().includes('sign up below')) && (
                  <div className="pt-2 border-t border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-rose-700 font-medium">Account not activated?</span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onClose();
                        onOpenStudentRegister();
                      }}
                    >
                      Activate Account →
                    </Button>
                  </div>
                )}
                {(error.toLowerCase().includes('not yet verified') ||
                  error.toLowerCase().includes('email not confirmed') ||
                  error.toLowerCase().includes('verification link') ||
                  error.toLowerCase().includes('verification')) && (
                  <div className="pt-2 border-t border-rose-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span className="text-[11px] text-rose-700">Need a fresh verification link?</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleResend}
                      disabled={resending || cooldown > 0}
                      className="border-rose-300 text-rose-800 hover:bg-rose-100/80"
                    >
                      <RefreshCw className={`w-3 h-3 ${resending ? 'animate-spin' : ''}`} />
                      <span>
                        {resending
                          ? 'Sending...'
                          : cooldown > 0
                          ? `Resend in ${cooldown}s`
                          : 'Resend Verification Email'}
                      </span>
                    </Button>
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          {resendStatus && (
            <Alert variant={resendStatus.isError ? 'destructive' : 'success'}>
              {resendStatus.isError ? (
                <AlertCircle className="w-4 h-4" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <AlertDescription>{resendStatus.message}</AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="modal-login-id">Roll / Enrollment No / Faculty ID</Label>
              <div className="relative">
                <Input
                  id="modal-login-id"
                  type="text"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  placeholder="e.g. 210106, FAC001, or name@hiet.ac.in"
                  className="pr-10"
                  autoFocus
                  required
                />
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
              </div>
            </div>

            <PasswordInput
              id="password"
              label="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your account password"
              autoComplete="current-password"
              required
              disabled={loading}
            />

            <Button
              type="submit"
              disabled={loading}
              size="lg"
              className="w-full tracking-wider uppercase mt-1"
            >
              {loading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>LOGIN</span>
                </>
              )}
            </Button>
          </form>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setShowForgotPassword(true)}
              className="text-xs text-slate-500 hover:text-[#0f2942] font-semibold hover:underline cursor-pointer"
            >
              Forgot Password?
            </button>
          </div>

          <Separator />

          <div className="space-y-2 text-xs text-center">
            <div>
              <span className="text-slate-500">New Student? </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenStudentRegister();
                }}
                className="font-bold text-[#0f2942] hover:underline cursor-pointer"
              >
                Verify &amp; Sign Up
              </button>
            </div>

            <div>
              <span className="text-slate-500">Faculty member? </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTeacherRegister();
                }}
                className="font-bold text-[#0f2942] hover:underline cursor-pointer"
              >
                Faculty verification / sign-in flow
              </button>
            </div>
          </div>

          {showForgotPassword && (
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs animate-fade-in text-slate-700 text-left">
              <div className="font-bold text-[#0f2942]">Forgot Password Assistance</div>
              <p className="text-[11px] leading-relaxed text-slate-600">
                Please contact your department HOD or the college administrative records desk with your roll number or faculty ID to receive a temporary reset password.
              </p>
              <button
                type="button"
                onClick={() => setShowForgotPassword(false)}
                className="text-[11px] font-bold text-[#0f2942] hover:underline mt-1 block cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
