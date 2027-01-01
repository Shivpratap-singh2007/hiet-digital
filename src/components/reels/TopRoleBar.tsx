import React, { useState } from 'react';
import { Bell, Compass, Link2, LogOut, Menu, Moon, Search, ShieldAlert, ShieldCheck, Sun } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useTheme } from '@/context/ThemeContext';
import { RoleSwitcher } from '@/components/layout/RoleSwitcher';
import { BottomSheetDrawer } from '@/components/reels/BottomSheetDrawer';
import { AccountSecuritySheet } from '@/components/auth/AccountSecuritySheet';
import { Tooltip } from '@/components/ui/Tooltip';
import { cn } from '@/lib/cn';

interface TopRoleBarProps {
  sidebarCollapsed: boolean;
  currentIndex: number;
  totalSlides: number;
  currentTitle?: string;
  onOpenNotices: () => void;
  onOpenSos: () => void;
  onOpenCommandSearch: () => void;
  onCopyDeepLink: () => void;
  onStartTour: () => void;
}

export const TopRoleBar: React.FC<TopRoleBarProps> = ({
  sidebarCollapsed,
  currentIndex,
  totalSlides,
  currentTitle,
  onOpenNotices,
  onOpenSos,
  onOpenCommandSearch,
  onCopyDeepLink,
  onStartTour,
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { activeRole } = useRole();
  const { isDark, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);

  const showSosInlineMobile = activeRole === 'student' || activeRole === 'security_guard';

  const slideLabel = `${String(currentIndex + 1).padStart(2, '0')} / ${String(
    Math.max(1, totalSlides)
  ).padStart(2, '0')}`;

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-40 transition-all duration-200 no-print',
          'bg-[#0A192F] text-white border-b border-white/10',
          'lg:bg-white lg:text-[#090D16] lg:border-[#E2E8F0]',
          sidebarCollapsed ? 'lg:left-[76px]' : 'lg:left-64'
        )}
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <div className="h-[56px] px-4 sm:px-5 lg:px-6 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="keep-light w-8 h-8 rounded-lg bg-white text-[#0A192F] font-extrabold text-xs flex items-center justify-center shrink-0 tracking-tighter shadow-sm lg:hidden">
              H
            </div>
            <div className="min-w-0 leading-tight lg:hidden">
              <p className="text-xs font-extrabold tracking-tight truncate">HIET Campus</p>
              <RoleSwitcher darkSurface compact />
            </div>

            <div className="hidden lg:flex items-center gap-2.5 min-w-0">
              <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#0A192F] text-white tabular-nums shrink-0 dark:bg-white dark:text-[#090B10]">
                {slideLabel}
              </span>
              <p className="text-sm font-extrabold text-[#090D16] truncate">
                {currentTitle ?? 'HIET Digital Campus'}
              </p>
            </div>
          </div>

          {/* Mobile (< lg): Strictly clean 3-control cluster (plus compact SOS only on Student/Guard) */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            {showSosInlineMobile && (
              <button
                type="button"
                onClick={onOpenSos}
                className="inline-flex items-center gap-1 px-2.5 h-8 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-[10px] font-extrabold tracking-wide active:scale-95 transition-all"
                aria-label="Emergency SOS"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>SOS</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white active:scale-95 transition-all"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onOpenNotices}
              className="relative w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white active:scale-95 transition-all"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-red-400" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white active:scale-95 transition-all"
              aria-label="Open menu and account actions"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>

          {/* Desktop (>= lg): Full executive control strip with tooltips */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <RoleSwitcher />

            <Tooltip label="Search & actions (Ctrl + K)">
              <button
                type="button"
                onClick={onOpenCommandSearch}
                className="h-8 px-2.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] flex items-center gap-1.5 text-[#090D16] active:scale-95 transition-all cursor-pointer"
                aria-label="Open command palette"
              >
                <Search className="w-3.5 h-3.5" />
                <kbd className="hidden xl:inline font-mono text-[10px] text-[#475569]">Ctrl K</kbd>
              </button>
            </Tooltip>

            <Tooltip label="Copy link to this screen">
              <button
                type="button"
                onClick={onCopyDeepLink}
                className="w-8 h-8 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#090D16] active:scale-95 transition-all cursor-pointer"
                aria-label="Copy deep link"
              >
                <Link2 className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip label="Guided tour">
              <button
                type="button"
                onClick={onStartTour}
                className="w-8 h-8 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#090D16] active:scale-95 transition-all cursor-pointer"
                aria-label="Start onboarding tour"
              >
                <Compass className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip label="Account & Security">
              <button
                type="button"
                onClick={() => setSecurityOpen(true)}
                className="w-8 h-8 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#090D16] active:scale-95 transition-all cursor-pointer"
                aria-label="Account and Security"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
              <button
                type="button"
                onClick={toggleTheme}
                className="w-8 h-8 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#090D16] active:scale-95 transition-all cursor-pointer"
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </Tooltip>

            <Tooltip label="Official notices">
              <button
                type="button"
                onClick={onOpenNotices}
                className="relative w-8 h-8 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#090D16] active:scale-95 transition-all cursor-pointer"
                aria-label="Open Official Notices"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
              </button>
            </Tooltip>

            <Tooltip label="Emergency SOS & Medical Leave">
              <button
                type="button"
                onClick={onOpenSos}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-[10px] font-extrabold tracking-wide active:scale-95 transition-all cursor-pointer"
                aria-label="Open Emergency SOS & Medical Leave"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>SOS</span>
              </button>
            </Tooltip>
          </div>
        </div>
      </header>

      {/* Mobile Profile & Quick Actions Sheet */}
      <BottomSheetDrawer
        isOpen={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={user?.fullName ?? 'Account & Tools'}
        subtitle={user?.studentProfile?.rollNo ?? user?.employeeCode ?? user?.email ?? 'HIET Digital Campus'}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setSecurityOpen(true);
            }}
            className="w-full p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-3 text-left text-xs font-bold text-[#090D16]"
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Account &amp; Security</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenCommandSearch();
            }}
            className="w-full p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-3 text-left text-xs font-bold text-[#090D16]"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>Search Modules &amp; Actions</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onCopyDeepLink();
            }}
            className="w-full p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-3 text-left text-xs font-bold text-[#090D16]"
          >
            <Link2 className="w-4 h-4 shrink-0" />
            <span>Copy Link to This Screen</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onStartTour();
            }}
            className="w-full p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-3 text-left text-xs font-bold text-[#090D16]"
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Replay Quick Tour</span>
          </button>

          {!showSosInlineMobile && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenSos();
              }}
              className="w-full p-3.5 rounded-2xl border border-red-200 bg-red-50 flex items-center gap-3 text-left text-xs font-bold text-[#DC2626]"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Emergency SOS &amp; Health Desk</span>
            </button>
          )}

          <button
            type="button"
            onClick={async () => {
              setMenuOpen(false);
              await logout();
              navigate('/login');
            }}
            className="w-full p-3.5 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-3 text-left text-xs font-bold text-[#DC2626]"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </BottomSheetDrawer>

      <AccountSecuritySheet
        isOpen={securityOpen}
        onClose={() => setSecurityOpen(false)}
      />
    </>
  );
};
