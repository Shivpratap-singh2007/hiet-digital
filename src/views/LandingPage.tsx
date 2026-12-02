import React, { useState } from 'react';
import {
  User,
  AlertCircle,
  LogIn,
  RefreshCw,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  QrCode,
  FileCheck,
  Building2,
  Sparkles,
  ArrowRight,
  GraduationCap
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatAuthError } from '../lib/authErrors';
import { areDevRoutesEnabled } from '../lib/envConfig';
import { PasswordInput } from '../components/auth/PasswordInput';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Alert, AlertDescription } from '../components/ui/alert';
import { Separator } from '../components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '../components/ui/dialog';

interface Props {
  onOpenLogin?: () => void;
  onOpenStudentRegister: () => void;
  onOpenTeacherRegister: () => void;
}

const CAMPUS_HIGHLIGHTS = [
  {
    icon: QrCode,
    title: 'Zero-Proxy TOTP Attendance',
    desc: 'Dynamic rotating QR codes with geofencing verification.'
  },
  {
    icon: FileCheck,
    title: 'Digital No-Dues & Hall Ticket',
    desc: 'Multi-department clearance and QR-verifiable admit cards.'
  },
  {
    icon: Building2,
    title: 'Hostel Outpass & Gate Security',
    desc: 'Warden approval with instant security gate barcode logs.'
  },
  {
    icon: Sparkles,
    title: '3D Campus & AI Assistant',
    desc: 'Role-aware campus helpdesk, circulars, and SLA grievances.'
  }
];

export const LandingPage: React.FC<Props> = ({
  onOpenStudentRegister,
  onOpenTeacherRegister
}) => {
  const { login, resendVerificationEmail } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const [showAbout, setShowAbout] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState<{ message: string; isError: boolean } | null>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown(prev => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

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
      if (!res.success) {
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

  const devRoutesEnabled = areDevRoutesEnabled();

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans flex flex-col selection:bg-[#0f2942] selection:text-white">
      {/* 1. PUBLIC INSTITUTIONAL HEADER */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 select-none">
            <div className="w-10 h-10 rounded-xl bg-white p-1 border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
              {!logoError ? (
                <img
                  src="/images/hiet_crest.png"
                  alt="HIET Crest"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full rounded-lg bg-[#0f2942] flex items-center justify-center text-white font-extrabold text-sm">
                  H
                </div>
              )}
            </div>
            <div>
              <span className="font-display font-extrabold text-[#0f2942] text-sm sm:text-base tracking-tight block leading-tight">
                HIET GROUP OF INSTITUTIONS
              </span>
              <span className="text-[11px] text-slate-500 font-medium hidden sm:block">
                Vidyanagar, Shahpur, Distt. Kangra (H.P.)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 text-xs">
            <Badge variant="info" className="hidden md:inline-flex">
              AICTE Approved • HPTU Affiliated
            </Badge>
            {devRoutesEnabled && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  window.location.href = '/dev/demo-accounts';
                }}
              >
                <span>Demo Switcher</span>
                <ArrowRight className="w-3 h-3" />
              </Button>
            )}
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAbout(true)}>
              About
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowContact(true)}>
              Contact
            </Button>
          </div>
        </div>
      </header>

      {/* 2. INSTITUTIONAL SPLIT-SCREEN PORTAL */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Left Institutional Showcase Column */}
          <section className="hidden lg:flex lg:col-span-7 flex-col justify-between rounded-3xl bg-[#0f2942] text-white p-8 xl:p-10 shadow-2xl border border-[#183B56] relative overflow-hidden">
            <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-white/5 pointer-events-none" />
            <div className="absolute -left-20 -bottom-20 w-64 h-64 rounded-full bg-sky-400/10 pointer-events-none" />

            <div className="relative space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-sky-200 tracking-wide uppercase">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
                <span>HIET Digital Campus ERP</span>
              </div>

              <h1 className="font-display text-3xl xl:text-4xl font-extrabold tracking-tight text-white leading-[1.15]">
                Unified Academic Governance &amp; Smart Campus Portal
              </h1>

              <p className="text-sm text-slate-200/90 leading-relaxed max-w-xl">
                Built for students, faculty, department heads, hostel wardens, campus security, and executive leadership—delivering paperless operations across Himachal Institute of Engineering &amp; Technology.
              </p>

              <div className="grid grid-cols-2 gap-3.5 pt-2">
                {CAMPUS_HIGHLIGHTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl bg-white/8 border border-white/12 p-4 space-y-1.5 backdrop-blur-xs hover:bg-white/12 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-xl bg-white/15 text-sky-200 flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h2 className="font-display text-xs font-bold text-white tracking-tight">
                        {item.title}
                      </h2>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative mt-8 pt-5 border-t border-white/15 flex items-center justify-between text-[11px] text-slate-300">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-sky-300" />
                <span className="font-semibold text-white">8 Role-Scoped Workspaces</span>
              </div>
              <span className="font-mono text-sky-200/90">Vidyanagar • Shahpur (H.P.)</span>
            </div>
          </section>

          {/* Right Sign-In Portal Card */}
          <section className="lg:col-span-5 flex justify-center w-full">
            <Card id="login-card" className="w-full max-w-md border-slate-200 shadow-xl overflow-hidden">
              <CardHeader className="pt-7 pb-5 px-6 sm:px-8 border-b border-slate-100 flex flex-col items-center text-center bg-slate-50/60 space-y-0">
                <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 p-1.5 flex items-center justify-center shadow-2xs mb-3">
                  <img
                    src="/images/hiet_crest.png"
                    alt="HIET Crest"
                    className="w-full h-full object-contain"
                  />
                </div>

                <p className="font-display font-extrabold text-[#0f2942] text-sm sm:text-base tracking-tight leading-snug">
                  HIET GROUP OF INSTITUTIONS
                </p>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Vidyanagar, Shahpur, Distt. Kangra (H.P.)
                </p>

                <Separator className="w-12 my-3.5 bg-slate-200" />

                <CardTitle className="text-xl text-slate-900">Sign In</CardTitle>
                <CardDescription className="mt-0.5">
                  Access your verified HIET Digital Campus account
                </CardDescription>
              </CardHeader>

              <CardContent className="p-6 sm:p-8 space-y-4">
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
                            onClick={onOpenStudentRegister}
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
                                : 'Resend Email'}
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

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="landing-identifier">Roll / Enrollment No / Faculty ID</Label>
                    <div className="relative">
                      <Input
                        id="landing-identifier"
                        type="text"
                        value={identifier}
                        onChange={e => setIdentifier(e.target.value)}
                        placeholder="e.g. 210106, FAC001, or name@hiet.ac.in"
                        className="pr-10"
                        required
                      />
                      <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3 pointer-events-none" />
                    </div>
                  </div>

                  <PasswordInput
                    id="landing-password"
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
                    className="w-full tracking-wider uppercase"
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

                <div className="space-y-2.5 text-xs text-center">
                  <div>
                    <span className="text-slate-500">New Student? </span>
                    <button
                      type="button"
                      onClick={onOpenStudentRegister}
                      className="font-bold text-[#0f2942] hover:underline cursor-pointer"
                    >
                      Verify &amp; Sign Up
                    </button>
                  </div>

                  <div>
                    <span className="text-slate-500">Faculty member? </span>
                    <button
                      type="button"
                      onClick={onOpenTeacherRegister}
                      className="font-bold text-[#0f2942] hover:underline cursor-pointer"
                    >
                      Faculty verification / sign-in flow
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </section>
        </div>
      </main>

      {/* 3. FOOTER */}
      <footer className="bg-white border-t border-slate-200 py-4 px-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>© 2026 Himachal Institute of Engineering &amp; Technology (HIET). All rights reserved.</span>
          <span className="font-semibold text-[#0f2942]">Affiliated to HPTU Hamirpur • Approved by AICTE</span>
        </div>
      </footer>

      {/* About Modal */}
      <Dialog open={showAbout} onOpenChange={setShowAbout}>
        <DialogContent className="max-w-md text-xs">
          <DialogHeader>
            <DialogTitle>About HIET Digital Campus</DialogTitle>
            <DialogDescription>Institutional Portal Overview</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-slate-600 leading-relaxed">
            <p>
              Himachal Institute of Engineering &amp; Technology (HIET), located at Vidyanagar, Shahpur, Distt. Kangra (H.P.), is an AICTE-approved premier technical institution affiliated with Himachal Pradesh Technical University (HPTU), Hamirpur.
            </p>
            <p>
              HIET Digital Campus provides centralized academic governance, verified attendance tracking, syllabus management, digital gate pass, and comprehensive ERP services for students and faculty.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setShowAbout(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Contact Modal */}
      <Dialog open={showContact} onOpenChange={setShowContact}>
        <DialogContent className="max-w-md text-xs">
          <DialogHeader>
            <DialogTitle>Contact Campus Administration</DialogTitle>
            <DialogDescription>Official HIET Campus Helpdesk</DialogDescription>
          </DialogHeader>
          <div className="space-y-3.5 text-slate-600">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#0f2942] shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900 block">Campus Address:</strong>
                <span>Vidyanagar, Shahpur, Distt. Kangra, Himachal Pradesh – 176206</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-[#0f2942] shrink-0" />
              <div>
                <strong className="text-slate-900 block">Helpdesk Phone:</strong>
                <span>+91 1892 238191 / +91 94180 11001</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-[#0f2942] shrink-0" />
              <div>
                <strong className="text-slate-900 block">Official Email:</strong>
                <span>info@hiet.ac.in • principal@hiet.ac.in</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setShowContact(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Forgot Password Modal */}
      <Dialog open={showForgotPassword} onOpenChange={setShowForgotPassword}>
        <DialogContent className="max-w-md text-xs">
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>Institutional Account Recovery</DialogDescription>
          </DialogHeader>
          <p className="text-slate-600 leading-relaxed">
            To reset your institutional account password, please contact your department HOD or the college administrative help desk with your University Roll Number / Faculty ID.
          </p>
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-slate-600">
            <div className="font-bold text-[#0f2942]">IT Cell &amp; Student Records Desk</div>
            <div>Administrative Block, Ground Floor</div>
            <div>Email: itcell@hiet.ac.in</div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={() => setShowForgotPassword(false)}>
              Understood
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
