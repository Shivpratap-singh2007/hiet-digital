import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronLeft, Download, GraduationCap, Link2, LogOut, Moon, Search, ShieldAlert, ShieldCheck, Sun, WifiOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useTheme } from '@/context/ThemeContext';
import { getNavigationForActiveRole } from '@/components/layout/navigationConfig';
import { RoleSwitcher } from '@/components/layout/RoleSwitcher';
import { AccountSecuritySheet } from '@/components/auth/AccountSecuritySheet';
import { Tooltip } from '@/components/ui/Tooltip';
import { useToast } from '@/components/ui/ToastProvider';
import { Button } from '@/components/ui/Primitives';
import { formatIstClock } from '@/lib/istDate';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

interface TopHeaderProps {
  onOpenCommandSearch: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ onOpenCommandSearch }) => {
  const { user, logout, isDemoMode } = useAuth();
  const { activeRole, isDayScholar } = useRole();
  const navigate = useNavigate();
  const location = useLocation();
  const { canInstall, installApp } = usePwaInstall();
  const { isDark, toggleTheme } = useTheme();
  const { pushToast } = useToast();
  const isOnline = useOnlineStatus();
  const [clock, setClock] = useState(() => formatIstClock());
  const [securityOpen, setSecurityOpen] = useState(false);

  const handleCopyDeepLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
      pushToast('Deep Link Copied', 'Anyone authorized can open this exact screen.', 'success');
    }
  };

  useEffect(() => {
    const id = setInterval(() => setClock(formatIstClock()), 1000);
    return () => clearInterval(id);
  }, []);

  const isRootDashboard =
    location.pathname === '/app/dashboard' ||
    location.pathname === '/app' ||
    location.pathname === '/app/command-center';

  const navPlan = getNavigationForActiveRole(activeRole, isDayScholar);
  const currentTitle =
    [...navPlan.primaryTabs, ...navPlan.moreItems].find((i) => i.path === location.pathname)?.label ??
    'HIET Campus';

  const handleBack = () => {
    if (location.key !== 'default') {
      navigate(-1);
    } else {
      navigate('/app/dashboard');
    }
  };

  return (
    <>
      {/* Mobile & Tablet Native App Navigation Bar (< lg) */}
      <header
        className="lg:hidden sticky top-0 z-40 min-h-[58px] bg-[#0A192F] text-white px-3 flex items-center justify-between gap-2 border-b border-white/10 shadow-sm no-print"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!isRootDashboard ? (
            <>
              <button
                type="button"
                onClick={handleBack}
                className="p-2 -ml-1.5 rounded-xl hover:bg-white/10 active:scale-95 transition-all shrink-0"
                aria-label="Go back"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="font-extrabold text-sm tracking-tight truncate">{currentTitle}</span>
            </>
          ) : (
            <>
              <div className="keep-light w-8 h-8 rounded-xl bg-white text-[#0A192F] flex items-center justify-center shrink-0 shadow-sm">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-xs tracking-tight truncate leading-none">
                  HIET Campus
                </div>
                <div className="mt-1">
                  <RoleSwitcher darkSurface compact />
                </div>
              </div>
            </>
          )}
          {!isOnline && <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl text-slate-200 hover:bg-white/10 active:scale-95 transition-all"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>
          <button
            type="button"
            onClick={onOpenCommandSearch}
            className="p-2 rounded-xl text-slate-200 hover:bg-white/10 active:scale-95 transition-all"
            aria-label="Search modules"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => setSecurityOpen(true)}
            className="p-2 rounded-xl text-slate-200 hover:bg-white/10 active:scale-95 transition-all"
            aria-label="Account and Security"
          >
            <ShieldCheck className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/notices')}
            className="p-2 rounded-xl text-slate-200 hover:bg-white/10 active:scale-95 transition-all"
            aria-label="Notifications"
          >
            <Bell className="w-[18px] h-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/health-leave')}
            className="ml-0.5 px-2.5 py-1.5 rounded-full bg-[#DC2626] text-white text-[10px] font-extrabold inline-flex items-center gap-1 active:scale-95 transition-all shadow-sm"
          >
            <ShieldAlert className="w-3 h-3" />
            <span>SOS</span>
          </button>
        </div>
      </header>

      {/* Desktop Top Header (>= lg) — Pure White */}
      <header className="hidden lg:flex sticky top-0 z-30 h-16 bg-white border-b border-[#E2E8F0] px-6 items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <RoleSwitcher />
          {isDemoMode && (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] whitespace-nowrap">
              Demo Preview
            </span>
          )}
          {!isOnline && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 border border-amber-200 text-[#D97706]">
              <WifiOff className="w-3 h-3" /> Offline Mode
            </span>
          )}
          <span className="font-mono text-xs text-[#475569] border-l border-[#E2E8F0] pl-3 whitespace-nowrap">
            IST {clock}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCommandSearch}
            className="h-9 px-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0A192F] text-xs text-[#475569] inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Search modules...</span>
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#090D16]">
              Ctrl K
            </kbd>
          </button>
          {canInstall && (
            <Button type="button" size="sm" variant="outline" onClick={() => installApp()}>
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </Button>
          )}
          <Tooltip label="Copy deep link">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleCopyDeepLink}
              aria-label="Copy link to this page"
            >
              <Link2 className="w-4 h-4" />
            </Button>
          </Tooltip>
          <Tooltip label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
          </Tooltip>
          <Tooltip label="Account & Security">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setSecurityOpen(true)}
              aria-label="Account and Security"
            >
              <ShieldCheck className="w-4 h-4" />
            </Button>
          </Tooltip>
          <Tooltip label="Campus notices">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => navigate('/app/notices')}
              aria-label="Campus Notices"
            >
              <Bell className="w-4 h-4" />
            </Button>
          </Tooltip>
          {user && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </Button>
          )}
        </div>
      </header>

      <AccountSecuritySheet
        isOpen={securityOpen}
        onClose={() => setSecurityOpen(false)}
      />
    </>
  );
};
