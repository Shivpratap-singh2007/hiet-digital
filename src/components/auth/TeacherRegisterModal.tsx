import React, { useState, useEffect } from 'react';
import { Search, CheckCircle2, AlertTriangle, Briefcase, ArrowRight, Mail, ShieldCheck, UserCheck, Building2, Clock, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { TeacherMaster } from '../../types';
import { formatAuthError, normalizeAuthEmail, isValidAuthEmail } from '../../lib/authErrors';
import { PasswordInput, PasswordRules } from './PasswordInput';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const TeacherRegisterModal: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const { verifyFaculty, registerTeacher, resendVerificationEmail } = useAuth();
  
  // Steps: 'verify' (Form) -> 'verified' (Confirmation Card) -> 'account' (Email & Password) -> 'verification_sent'
  const [step, setStep] = useState<'verify' | 'verified' | 'account' | 'verification_sent'>('verify');
  const [fullName, setFullName] = useState('');
  const [facultyId, setFacultyId] = useState('');
  const [verifiedTeacher, setVerifiedTeacher] = useState<TeacherMaster | null>(null);
  
  // Account Creation Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Email verification cooldown & resend states
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<{ message: string; isError: boolean } | null>(null);

  // 60-second cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleReset = () => {
    setStep('verify');
    setFullName('');
    setFacultyId('');
    setVerifiedTeacher(null);
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setError('');
    setRegisteredEmail('');
    setCooldown(0);
    setResending(false);
    setResendStatus(null);
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  // Step 1: Verification of Full Name + Faculty ID against college records
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return; // Prevent double click
    setError('');

    const cleanName = fullName.trim();
    const cleanId = facultyId.trim();

    if (!cleanName || !cleanId) {
      setError('Please enter both your Full Name and Faculty ID.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyFaculty(cleanId, cleanName);
      if (res.success && res.data) {
        setVerifiedTeacher(res.data);
        const teacherEmail = normalizeAuthEmail(res.data.college_email || (res.data as any).email);
        setEmail(teacherEmail);
        setStep('verified');
      } else {
        setError(res.error || 'Faculty verification failed.');
      }
    } catch (err: any) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Account Creation via Supabase Auth & DB-verified Role
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return; // Prevent double click
    if (!verifiedTeacher) return;
    setError('');

    const normalizedEmail = normalizeAuthEmail(email);
    if (!normalizedEmail || !isValidAuthEmail(normalizedEmail)) {
      setError('Please enter a valid college email address.');
      return;
    }

    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter your password.');
      return;
    }

    if (import.meta.env.DEV) {
      console.log('[TeacherRegisterModal] Submitting registration with normalized email:', {
        original: email,
        normalized: normalizedEmail,
        length: normalizedEmail.length,
        charCodes: [...normalizedEmail].map(c => c.charCodeAt(0))
      });
    }

    setLoading(true);
    try {
      // Role is strictly locked and assigned by the verified database record
      const res = await registerTeacher(verifiedTeacher, password, normalizedEmail);
      if (res.success) {
        if (res.emailVerificationRequired) {
          setRegisteredEmail(normalizedEmail);
          setStep('verification_sent');
          setCooldown(60); // 60s cooldown timer
          setResendStatus({
            message: 'A verification link has been sent to your email. Please verify before signing in.',
            isError: false
          });
        } else {
          handleReset();
          onSuccess();
        }
      } else {
        setError(res.error || 'Account creation failed. Please try again.');
      }
    } catch (err: any) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    setResending(true);
    setResendStatus(null);
    try {
      const targetEmail = normalizeAuthEmail(registeredEmail || email);
      const res = await resendVerificationEmail(targetEmail);
      if (res.success) {
        setCooldown(60);
        setResendStatus({
          message: 'A fresh verification link has been sent. Please check your inbox and spam folder.',
          isError: false
        });
      } else {
        setResendStatus({
          message: res.error || 'Unable to send verification email. Please try again later.',
          isError: true
        });
      }
    } catch (err: any) {
      setResendStatus({
        message: formatAuthError(err),
        isError: true
      });
    } finally {
      setResending(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) handleClose(); }}>
      <DialogContent className="max-w-lg rounded-3xl p-0 overflow-hidden max-h-[92vh] flex flex-col gap-0">
        {/* Modal Header */}
        <DialogHeader className="flex flex-row items-center justify-between p-4 sm:p-5 border-b border-slate-100 bg-slate-50/80 shrink-0 pr-12 space-y-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-600 text-white flex items-center justify-center shadow-xs shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <Badge variant="warning" className="text-[10px] font-black uppercase tracking-widest mb-1 px-2 py-0">
                WELCOME TO HIET
              </Badge>
              <DialogTitle className="text-base leading-tight">Faculty Sign Up</DialogTitle>
              <DialogDescription className="sr-only">Faculty verification and account creation</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {error && step !== 'verification_sent' && (
            <Alert variant="destructive">
              <AlertTriangle className="w-4 h-4" />
              <AlertTitle>Verification Error</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* STEP 1: VERIFICATION FORM */}
          {step === 'verify' && (
            <form onSubmit={handleVerify} className="space-y-4">
              <Alert variant="warning">
                <ShieldCheck className="w-4 h-4" />
                <AlertTitle>Official College Database Verification</AlertTitle>
                <AlertDescription className="space-y-2 mt-1">
                  <p>
                    Please enter your registered <strong>Full Name</strong> and unique <strong>Faculty ID</strong> as recorded in the HIET college database.
                  </p>
                  <div className="text-[11px] font-medium border-t border-amber-200/60 pt-1.5">
                    ℹ️ <em>Role (Teacher or Head of Department) is securely determined by college records. Manual role selection is not permitted.</em>
                  </div>
                </AlertDescription>
              </Alert>

              <div className="space-y-1.5">
                <Label htmlFor="teacher-reg-name" className="uppercase tracking-wider">Full Name</Label>
                <div className="relative">
                  <Input
                    id="teacher-reg-name"
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="pr-10 h-11 font-semibold"
                    required
                    autoFocus
                  />
                  <UserCheck className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="teacher-reg-id" className="uppercase tracking-wider">Faculty ID</Label>
                <div className="relative">
                  <Input
                    id="teacher-reg-id"
                    type="text"
                    value={facultyId}
                    onChange={e => setFacultyId(e.target.value)}
                    placeholder="Enter your faculty ID"
                    className="pr-10 h-11 uppercase font-mono font-bold tracking-wider"
                    required
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Verifying with Database...' : (
                    <>
                      <span>Verify Faculty</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}

          {/* STEP 2: CONFIRMATION CARD */}
          {step === 'verified' && verifiedTeacher && (
            <div className="space-y-4 animate-fade-in">
              <Alert variant="success" className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5" />
                <div>
                  <AlertTitle>Faculty Verified</AlertTitle>
                  <AlertDescription className="text-[11px]">
                    Record matched and verified against HIET College Master Database
                  </AlertDescription>
                </div>
              </Alert>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                    College Master Record (Database Source of Truth)
                  </span>
                  <Badge variant="success" className="text-[10px]">
                    Status: Verified
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">Name</span>
                    <span className="font-bold text-slate-900 text-sm">
                      {verifiedTeacher.full_name || verifiedTeacher.name}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">Faculty ID</span>
                    <span className="font-mono font-extrabold text-amber-700 text-sm">
                      {verifiedTeacher.faculty_id}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">Department</span>
                    <span className="font-semibold text-slate-800 text-xs flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-slate-500" />
                      {verifiedTeacher.department}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[10px] font-bold uppercase tracking-wider block">Role</span>
                    <Badge variant="info" className="mt-0.5">
                      {(verifiedTeacher.role === 'hod' || verifiedTeacher.is_hod) ? 'HOD' : 'Teacher'}
                    </Badge>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-200 text-xs text-slate-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-400">Designation</span>
                  <span className="font-medium text-slate-700">{verifiedTeacher.designation}</span>
                </div>
              </div>

              <div className="pt-2 flex justify-between items-center border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep('verify')}
                  className="text-xs text-slate-500 hover:text-[#0f2942] font-semibold cursor-pointer"
                >
                  ← Re-verify Record
                </button>
                <Button
                  type="button"
                  onClick={() => setStep('account')}
                  className="bg-amber-600 hover:bg-amber-700"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: ACCOUNT CREATION */}
          {step === 'account' && verifiedTeacher && (
            <form onSubmit={handleCreateAccount} className="space-y-4 animate-fade-in">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 block font-bold uppercase">Account For</span>
                  <span className="font-bold text-slate-800">
                    {verifiedTeacher.full_name || verifiedTeacher.name}
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">
                    ({verifiedTeacher.faculty_id})
                  </span>
                </div>
                <Badge variant="warning" className="text-[10px] uppercase">
                  Role: {(verifiedTeacher.role === 'hod' || verifiedTeacher.is_hod) ? 'HOD' : 'Teacher'} (Locked)
                </Badge>
              </div>

              <div className="space-y-1">
                <Label htmlFor="teacher-reg-email">Email / College Email</Label>
                <div className="relative">
                  <Input
                    id="teacher-reg-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="name.department@hiet.ac.in"
                    required
                    className="pr-10"
                  />
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                </div>
              </div>

              <PasswordInput
                id="new-password"
                label="Password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Create a secure password (min 6 characters)"
                autoComplete="new-password"
                required
              />

              <PasswordInput
                id="confirm-password"
                label="Confirm Password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                required
              />

              <PasswordRules />

              <Alert variant="warning">
                <AlertDescription className="text-[11px]">
                  🔒 <strong>Secure Authentication:</strong> Credentials are encrypted and handled via Supabase Authentication. Passwords are never stored in plain text or in the faculty directory table.
                </AlertDescription>
              </Alert>

              <div className="pt-3 flex justify-between items-center border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep('verified')}
                  className="text-xs text-slate-500 hover:text-[#0f2942] font-semibold cursor-pointer"
                >
                  ← Back to Verified Details
                </button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="bg-amber-600 hover:bg-amber-700"
                >
                  {loading ? 'Creating Faculty Account...' : 'Complete Account Creation'}
                </Button>
              </div>
            </form>
          )}

          {step === 'verification_sent' && (
            <div className="space-y-4 py-2">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200 shadow-xs">
                  <Mail className="w-6 h-6 animate-pulse" />
                </div>
                <h4 className="font-display text-base font-extrabold text-[#0f2942]">Verify Your Faculty Email</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  A verification link has been dispatched to:
                </p>
                <div className="p-2.5 bg-amber-50/70 border border-amber-200/80 rounded-xl font-mono font-bold text-xs text-amber-900 inline-block px-4">
                  {registeredEmail || email}
                </div>
              </div>

              <Alert variant="warning">
                <Clock className="w-4 h-4" />
                <AlertTitle>Action Required</AlertTitle>
                <AlertDescription className="text-[11px]">
                  Please check your inbox (and Spam/Junk folder) and click the verification link before logging in to your faculty account.
                </AlertDescription>
              </Alert>

              {resendStatus && (
                <Alert variant={resendStatus.isError ? 'destructive' : 'success'}>
                  {resendStatus.isError ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <AlertDescription>{resendStatus.message}</AlertDescription>
                </Alert>
              )}

              <div className="pt-2 border-t border-slate-100 space-y-2.5">
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 font-medium">
                    Didn&apos;t receive the email?
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResend}
                    disabled={resending || cooldown > 0}
                    className="w-full sm:w-auto"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin text-amber-600' : ''}`} />
                    <span>
                      {resending
                        ? 'Sending Email...'
                        : cooldown > 0
                        ? `Resend available in ${cooldown}s`
                        : 'Resend Verification Email'}
                    </span>
                  </Button>
                </div>

                <Button
                  type="button"
                  onClick={handleClose}
                  className="w-full bg-amber-600 hover:bg-amber-700"
                >
                  Proceed to Sign In
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
