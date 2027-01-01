import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  QrCode,
  Layers,
  Lock,
  ArrowRight,
  Download,
  Building2,
  Eye,
  EyeOff,
  CheckCircle2,
  Moon,
  Sun,
} from 'lucide-react';
import { APP_META, ROLE_LABELS } from '@/config/constants';
import { isSupabaseConfigured, supabase } from '@/config/supabaseClient';
import { formatAuthError } from '@/services/sessionTracker';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { sanitizeRedirectPath } from '@/lib/securityGuards';
import { useToast } from '@/components/ui/ToastProvider';
import type { UserAccount } from '@/types';
import { Badge, Button, Card, FormFieldError, Input } from '@/components/ui/Primitives';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const safeNextPath = sanitizeRedirectPath(
    searchParams.get('next') ?? searchParams.get('redirect'),
    '/app/dashboard'
  );
  const { login, verifyMfaChallenge, loginAsDemo, demoAccounts, isDemoAllowed } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { canInstall, installApp } = usePwaInstall();
  const { pushToast } = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [idError, setIdError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [showDemoGrid, setShowDemoGrid] = useState(isDemoAllowed);
  const revokedBanner = searchParams.get('reason') === 'revoked';

  const groupedPersonas = useMemo(() => {
    const groups: { title: string; list: UserAccount[] }[] = [
      { title: 'Executive & Admin', list: [] },
      { title: 'Faculty & Hostel Wardens', list: [] },
      { title: 'Operations Staff', list: [] },
      { title: 'Students & Parent', list: [] },
    ];
    for (const acc of demoAccounts) {
      const roles = acc.roles.map((r) => r.role);
      if (roles.some((r) => r === 'md' || r === 'principal' || r === 'admin')) {
        groups[0].list.push(acc);
      } else if (roles.some((r) => r === 'faculty' || r === 'hod' || r === 'warden')) {
        groups[1].list.push(acc);
      } else if (roles.some((r) => r === 'security_guard' || r === 'library_staff')) {
        groups[2].list.push(acc);
      } else {
        groups[3].list.push(acc);
      }
    }
    return groups.filter((g) => g.list.length > 0);
  }, [demoAccounts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIdError(null);
    setPwError(null);

    if (mfaFactorId) {
      if (!/^\d{6}$/.test(mfaCode.trim())) {
        setErrorMsg('Please enter the 6-digit code from your authenticator app.');
        return;
      }
      setSubmitting(true);
      const mfaRes = await verifyMfaChallenge(mfaFactorId, mfaCode);
      setSubmitting(false);
      if (!mfaRes.success) {
        setErrorMsg(mfaRes.error ?? 'Invalid verification code.');
        return;
      }
      pushToast('Signed In (2FA Verified)', 'Welcome to HIET Digital Campus.', 'success');
      navigate(safeNextPath, { replace: true });
      return;
    }

    if (forgotMode) {
      const cleanEmail = identifier.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        setIdError('Enter your registered college email address.');
        return;
      }
      if (!isSupabaseConfigured || !supabase) {
        setErrorMsg('Password reset requires a live backend connection.');
        return;
      }
      setSubmitting(true);
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setSubmitting(false);
      if (error) {
        setErrorMsg(formatAuthError(error.message));
        return;
      }
      setForgotSent(true);
      pushToast('Reset Link Sent', 'Check your email inbox to set a new password.', 'success');
      return;
    }

    const cleanId = identifier.trim();
    let hasErr = false;
    if (!cleanId) {
      setIdError(isDemoAllowed ? 'Enter your Email, Roll No, or Employee Code.' : 'Enter your college email address.');
      hasErr = true;
    } else if (!isDemoAllowed && !cleanId.includes('@')) {
      setIdError('Please enter a valid email address (e.g. name@hiet.ac.in).');
      hasErr = true;
    }
    if (!password) {
      setPwError('Password is required to sign in.');
      hasErr = true;
    } else if (password.length < 4) {
      setPwError('Password appears too short.');
      hasErr = true;
    }
    if (hasErr) return;

    setSubmitting(true);
    const res = await login(identifier, password);
    setSubmitting(false);

    if (res.mfaRequired && res.factorId) {
      setMfaFactorId(res.factorId);
      setMfaCode('');
      setErrorMsg(null);
      return;
    }

    if (!res.success) {
      setErrorMsg(res.error ?? 'Authentication failed.');
      return;
    }
    pushToast('Signed In', 'Welcome to HIET Digital Campus.', 'success');
    navigate(safeNextPath, { replace: true });
  };

  const handleQuickDemo = (userId: string, name: string) => {
    loginAsDemo(userId);
    pushToast('Demo Preview Active', `Signed in as ${name}`, 'success');
    navigate(safeNextPath, { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Deep Institutional Navy Brand Panel */}
      <div className="lg:w-[42%] bg-[#0A192F] text-white p-6 sm:p-10 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.06] pointer-events-none"
          viewBox="0 0 600 800"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0,180 Q150,120 300,180 T600,180" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M0,260 Q150,200 300,260 T600,260" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
          <path d="M0,620 Q150,560 300,620 T600,620" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="keep-light w-11 h-11 rounded-2xl bg-white text-[#0A192F] flex items-center justify-center font-black text-base shadow-md shrink-0">
                H
              </div>
              <div>
                <p className="text-sm font-extrabold tracking-tight">{APP_META.name}</p>
                <p className="text-[11px] text-slate-300">{APP_META.location}</p>
              </div>
            </div>
            <Badge tone="navy">
              {isSupabaseConfigured
                ? isDemoAllowed
                  ? 'Connected + Demo'
                  : 'Production Live'
                : 'Preview Mode'}
            </Badge>
          </div>

          <div className="mt-5 lg:mt-14 space-y-2 lg:space-y-3.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold tracking-wide text-slate-200">
              <Building2 className="w-3.5 h-3.5" /> Institutional Campus ERP
            </span>
            <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
              Precision Campus Governance for HIET Shahpur.
            </h1>
            <p className="hidden sm:block text-xs sm:text-sm text-slate-300 leading-relaxed max-w-md">
              Built for phones, tablets, and desktops across Students, Faculty, HODs, Class In-Charges,
              Hostels, Security, Parents, Principal, and the Managing Director.
            </p>
          </div>

          <div className="hidden lg:grid mt-7 grid-cols-2 gap-2.5 text-xs">
            {[
              { icon: QrCode, title: '7s Anti-Proxy QR', desc: 'GPS proximity + Single Device Lock' },
              { icon: Layers, title: 'Multi-Role Switcher', desc: 'Instant role scopes without relogin' },
              { icon: Lock, title: 'Strict Hostel Privacy', desc: 'Day scholar & Boys/Girls isolation' },
              { icon: ShieldCheck, title: 'MD Command Center', desc: 'Realtime campus & faculty presence' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-start gap-2.5"
              >
                <item.icon className="w-4 h-4 text-white shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-white">{item.title}</p>
                  <p className="text-[11px] text-slate-300 mt-0.5">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 mt-7 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-300">
          <span>
            {APP_META.university} • {APP_META.vendor}
          </span>
          {canInstall && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={installApp}
              className="keep-light bg-white text-[#0A192F] hover:bg-slate-100 border-white"
            >
              <Download className="w-3.5 h-3.5" /> Install Mobile App
            </Button>
          )}
        </div>
      </div>

      {/* Right Authentication + Optional Demo Mode Selector */}
      <div className="flex-1 p-4 sm:p-8 lg:p-10 flex flex-col justify-center overflow-y-auto">
        <div className="w-full max-w-2xl mx-auto space-y-5">
          <Card className="p-5 sm:p-8">
            <div className="mb-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-[#090D16] tracking-tight">
                  {mfaFactorId ? 'Two-Factor Verification' : 'Institutional Sign-In'}
                </h2>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="w-8 h-8 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-center text-[#090D16] hover:border-[#0A192F]"
                    aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                  <Badge tone="navy" className="font-mono">IST Portal</Badge>
                </div>
              </div>
              <p className="text-xs text-[#475569] mt-1">
                {forgotMode
                  ? 'Enter your college email to receive a secure password reset link.'
                  : mfaFactorId
                  ? 'Enter the 6-digit code generated by your Authenticator App.'
                  : `Sign in with your College Email${isDemoAllowed ? ', Roll No, or Employee Code' : ''}.`}
              </p>
            </div>

            {revokedBanner && !errorMsg && (
              <div role="alert" className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-[#D97706]">
                You were signed out from another device. Please sign in again to continue.
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {forgotMode ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#090D16] mb-1.5">
                      Registered College Email
                    </label>
                    <Input
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setIdError(null);
                        setForgotSent(false);
                      }}
                      placeholder="name@hiet.ac.in"
                    />
                    <FormFieldError id="login-forgot-err" message={idError} />
                  </div>
                  {forgotSent && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-[#059669]">
                      Reset link sent! Open your email inbox and follow the link to choose a new password.
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(false);
                      setForgotSent(false);
                      setErrorMsg(null);
                    }}
                    className="text-[11px] font-bold text-[#172A46] hover:underline"
                  >
                    ← Back to Sign In
                  </button>
                </div>
              ) : mfaFactorId ? (
                <div>
                  <label className="block text-[11px] font-bold text-[#090D16] mb-1.5">
                    6-Digit Authenticator Code
                  </label>
                  <Input
                    name="one-time-code"
                    value={mfaCode}
                    onChange={(e) => {
                      setMfaCode(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="123456"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    autoFocus
                    className="font-mono tracking-widest text-center text-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setMfaFactorId(null);
                      setMfaCode('');
                      setErrorMsg(null);
                    }}
                    className="mt-2 text-[11px] font-bold text-[#172A46] hover:underline"
                  >
                    ← Back to email &amp; password
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-[#090D16] mb-1.5">
                      {isDemoAllowed ? 'Email / Roll No / Employee Code' : 'Institutional Email Address'}
                    </label>
                    <Input
                      name="username"
                      type={isDemoAllowed ? 'text' : 'email'}
                      inputMode="email"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setIdError(null);
                      }}
                      placeholder={isDemoAllowed ? 'anuj.sharma@hiet.ac.in or HIET-CSE-2026-001' : 'name@hiet.ac.in'}
                      autoComplete="username"
                      aria-invalid={Boolean(idError)}
                      aria-describedby={idError ? 'login-id-err' : undefined}
                    />
                    <FormFieldError id="login-id-err" message={idError} />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="text-[11px] font-bold text-[#090D16]">Password</label>
                      <div className="flex items-center gap-3">
                        {isSupabaseConfigured && (
                          <button
                            type="button"
                            onClick={() => {
                              setForgotMode(true);
                              setErrorMsg(null);
                              setPwError(null);
                            }}
                            className="text-[11px] font-bold text-[#172A46] hover:underline"
                          >
                            Forgot Password?
                          </button>
                        )}
                        {isDemoAllowed && (
                          <button
                            type="button"
                            onClick={() => {
                              setIdentifier('anuj.sharma@hiet.ac.in');
                              setPassword('Hiet@12345');
                              setIdError(null);
                              setPwError(null);
                            }}
                            className="text-[11px] font-bold text-[#172A46] hover:underline"
                          >
                            Fill Multi-Role Faculty Sample
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="relative">
                      <Input
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setPwError(null);
                        }}
                        placeholder={isDemoAllowed ? 'Demo password: Hiet@12345' : 'Enter password'}
                        autoComplete="current-password"
                        aria-invalid={Boolean(pwError)}
                        aria-describedby={pwError ? 'login-pw-err' : undefined}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#090D16] p-1"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <FormFieldError id="login-pw-err" message={pwError} />
                  </div>
                </>
              )}

              {errorMsg && (
                <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]">
                  {errorMsg}
                </div>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting
                  ? 'Verifying...'
                  : forgotMode
                  ? 'Send Reset Link'
                  : mfaFactorId
                  ? 'Verify 2FA Code'
                  : 'Sign In to Campus ERP'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>
          </Card>

          {isDemoAllowed && (
            <Card className="p-4 sm:p-6 bg-white">
              <div className="pb-3 border-b border-[#E2E8F0] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <h3 className="text-sm font-extrabold text-[#090D16]">Demo Mode</h3>
                    <Badge tone="pending">Seeded Preview</Badge>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => setShowDemoGrid((v) => !v)}
                  >
                    {showDemoGrid ? 'Hide' : 'Show All'}
                  </Button>
                </div>
                <p className="text-[11px] text-[#475569]">
                  Instant role preview for evaluating HIET Digital Campus workflows.
                </p>
              </div>

              {showDemoGrid && (
                <div className="mt-4 space-y-4">
                  {groupedPersonas.map((group) => (
                    <div key={group.title} className="space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#475569]">
                        {group.title}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {group.list.map((acc, idx) => {
                          const isOrphan = group.list.length % 2 === 1 && idx === group.list.length - 1;
                          const sp = acc.studentProfile;
                          const roleTag = acc.roles.map((r) => ROLE_LABELS[r.role]).join(' + ');
                          const detail = sp
                            ? `${sp.rollNo} • ${
                                sp.residenceType === 'hosteler'
                                  ? `${sp.hostelName ?? 'Hostel'} (${sp.gender})`
                                  : 'Day Scholar'
                              }`
                            : `${acc.employeeCode ?? acc.email}`;

                          return (
                            <button
                              key={acc.id}
                              type="button"
                              onClick={() => handleQuickDemo(acc.id, acc.fullName)}
                              className={`text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#0A192F] hover:bg-[#F8FAFC] active:scale-[0.99] transition-all flex items-start justify-between gap-2 group cursor-pointer ${
                                isOrphan ? 'sm:col-span-2' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-extrabold text-[#090D16] truncate">
                                    {acc.fullName}
                                  </span>
                                  {acc.roles.length > 1 && (
                                    <Badge tone="navy">{acc.roles.length} Roles</Badge>
                                  )}
                                </div>
                                <p className="text-[10px] font-bold text-[#172A46] mt-0.5 truncate">
                                  {roleTag}
                                </p>
                                <p className="font-mono text-[10px] text-[#475569] mt-0.5 truncate">
                                  {detail}
                                </p>
                              </div>
                              <CheckCircle2 className="w-4 h-4 text-slate-300 group-hover:text-[#0A192F] shrink-0 mt-0.5" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
