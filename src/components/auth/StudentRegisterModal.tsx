import React, { useState, useEffect } from 'react';
import { Search, CheckCircle2, AlertTriangle, GraduationCap, ArrowRight, Phone, ShieldCheck, Mail, RefreshCw, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { StudentMaster } from '../../types';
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

export const StudentRegisterModal: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const { verifyStudentRollNo, registerStudent, resendVerificationEmail } = useAuth();
  const [step, setStep] = useState<'verify' | 'confirm' | 'verification_sent'>('verify');
  const [rollNo, setRollNo] = useState('');
  const [verifiedStudent, setVerifiedStudent] = useState<StudentMaster | null>(null);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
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

  const handleClose = () => {
    setError('');
    setLoading(false);
    setResending(false);
    setResendStatus(null);
    onClose();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return; // Prevent double click
    setError('');
    const cleanRoll = rollNo.trim().toUpperCase();
    if (!cleanRoll) {
      setError('Please enter your official HIET Roll Number.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyStudentRollNo(cleanRoll);
      if (res.success && res.data) {
        setVerifiedStudent(res.data);
        const studentEmail = normalizeAuthEmail(res.data.college_email || (res.data as any).email);
        setEmail(studentEmail);
        setPhone(res.data.phone || '');
        setStep('confirm');
      } else {
        setError(res.error || 'Student record not found. Please contact college administration.');
      }
    } catch (err: any) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return; // Prevent double click
    if (!verifiedStudent) return;
    setError('');

    const normalizedEmail = normalizeAuthEmail(email);
    if (!normalizedEmail || !isValidAuthEmail(normalizedEmail)) {
      setError('Please enter a valid email address (e.g. aditya.cse002@hiet.ac.in or your personal Gmail).');
      return;
    }

    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    if (import.meta.env.DEV) {
      console.log('[StudentRegisterModal] Submitting registration with normalized email:', {
        original: email,
        normalized: normalizedEmail,
        length: normalizedEmail.length,
        charCodes: [...normalizedEmail].map(c => c.charCodeAt(0))
      });
    }

    setLoading(true);
    const updatedStudent: StudentMaster = {
      ...verifiedStudent,
      college_email: normalizedEmail,
      phone: phone.trim() || verifiedStudent.phone
    };

    try {
      const res = await registerStudent(updatedStudent, password, normalizedEmail);
      if (res.success) {
        if (res.emailVerificationRequired) {
          setRegisteredEmail(normalizedEmail);
          setStep('verification_sent');
          setCooldown(60); // 60s cooldown for resend
          setResendStatus({
            message: 'A verification link has been sent to your email. Please verify before signing in.',
            isError: false
          });
        } else {
          onSuccess();
          handleClose();
        }
      } else {
        setError(res.error || 'Registration failed. Please try again.');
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
            <div className="w-10 h-10 rounded-2xl bg-[#0f2942] text-white flex items-center justify-center shadow-xs shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base">Student Registration</DialogTitle>
              <DialogDescription className="text-[11px] font-medium">HIET Master Database Verification</DialogDescription>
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

          {step === 'verify' && (
            <form onSubmit={handleVerify} className="space-y-4">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-700 leading-relaxed">
                <span className="font-bold block mb-1 text-[#0f2942]">Enrolled Student Verification</span>
                Registration is restricted to enrolled students. Enter your university roll number to lookup your master academic record.
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="student-reg-roll" className="uppercase tracking-wider">
                  University Roll Number
                </Label>
                <div className="relative">
                  <Input
                    id="student-reg-roll"
                    type="text"
                    value={rollNo}
                    onChange={e => setRollNo(e.target.value)}
                    placeholder="Enter University Roll Number"
                    className="pr-10 h-11 uppercase font-mono font-bold tracking-wider"
                    required
                    autoFocus
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <Button type="button" variant="ghost" onClick={handleClose}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Verifying...' : (
                    <>
                      <span>Verify Roll Number</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}

          {step === 'confirm' && (
            <form onSubmit={handleCreateAccount} className="space-y-4">
              <Alert variant="success">
                <CheckCircle2 className="w-4 h-4" />
                <AlertDescription className="font-medium">
                  Student record verified in HIET Master Database!
                </AlertDescription>
              </Alert>

              {/* Verified Identity Read-Only Summary */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <span className="font-extrabold text-[#0f2942] uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0f2942]" />
                    Verified College Master Identity (Locked)
                  </span>
                  <Badge variant="info" className="font-mono text-[10px]">
                    {verifiedStudent?.roll_no}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-slate-400 text-[10px] block">Student Name</span>
                    <span className="font-bold text-slate-800">{verifiedStudent?.name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Date of Birth</span>
                    <span className="font-medium text-slate-800">{verifiedStudent?.dob}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Father&apos;s Name</span>
                    <span className="font-medium text-slate-800">{verifiedStudent?.father_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Mother&apos;s Name</span>
                    <span className="font-medium text-slate-800">{verifiedStudent?.mother_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Department &amp; Branch</span>
                    <span className="font-medium text-slate-800">{verifiedStudent?.department} • {verifiedStudent?.branch}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px] block">Semester &amp; Section</span>
                    <span className="font-medium text-slate-800">Sem {verifiedStudent?.semester} (Sec {verifiedStudent?.section})</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/80">
                  <span className="text-slate-400 text-[10px] block">College Email</span>
                  <span className="font-mono text-slate-700">{verifiedStudent?.college_email}</span>
                </div>
              </div>

              {/* Account Creation Credentials */}
              <div className="space-y-3 pt-1">
                <div className="space-y-1">
                  <Label htmlFor="student-reg-email">Email / Gmail Address (Login ID)</Label>
                  <div className="relative">
                    <Input
                      id="student-reg-email"
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="e.g. yourname@gmail.com or college email"
                      required
                      className="pr-10"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    You can use your personal Gmail or official HIET email address.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <PasswordInput
                    id="new-password"
                    label="Create Password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    autoComplete="new-password"
                    required
                  />

                  <PasswordInput
                    id="confirm-password"
                    label="Confirm Password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    required
                  />
                </div>
                <PasswordRules />

                <div className="space-y-1">
                  <Label htmlFor="student-reg-phone">Contact Phone Number (Optional)</Label>
                  <div className="relative">
                    <Input
                      id="student-reg-phone"
                      type="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="+91 94180 XXXXX"
                      className="pr-10"
                    />
                    <Phone className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex justify-between items-center border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep('verify')}
                  className="text-xs text-slate-500 hover:text-[#0f2942] font-semibold cursor-pointer"
                >
                  ← Back to Roll No
                </button>
                <Button
                  type="submit"
                  disabled={loading}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {loading ? 'Creating Account...' : 'Complete Account Creation'}
                </Button>
              </div>
            </form>
          )}

          {step === 'verification_sent' && (
            <div className="space-y-4 py-2">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 bg-blue-50 text-[#0f2942] rounded-2xl flex items-center justify-center mx-auto border border-blue-100 shadow-xs">
                  <Mail className="w-6 h-6 animate-pulse" />
                </div>
                <h4 className="font-display text-base font-extrabold text-[#0f2942]">Verify Your Email Address</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  A verification link has been dispatched to:
                </p>
                <div className="p-2.5 bg-blue-50/70 border border-blue-200/80 rounded-xl font-mono font-bold text-xs text-[#0f2942] inline-block px-4">
                  {registeredEmail || email}
                </div>
              </div>

              <Alert variant="warning">
                <Clock className="w-4 h-4" />
                <AlertTitle>Action Required</AlertTitle>
                <AlertDescription className="text-[11px]">
                  Please check your inbox (and Spam/Junk folder) and click the verification link before logging in.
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
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin text-[#0f2942]' : ''}`} />
                    <span>
                      {resending
                        ? 'Sending Email...'
                        : cooldown > 0
                        ? `Resend available in ${cooldown}s`
                        : 'Resend Verification Email'}
                    </span>
                  </Button>
                </div>

                <Button type="button" onClick={handleClose} className="w-full">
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
