import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useNavigate } from 'react-router-dom';
import { Download, LayoutGrid, LogOut, Search, X } from 'lucide-react';
import { ROLE_LABELS } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useDebounce } from '@/hooks/useDebounce';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { getNavigationForActiveRole, type NavItem } from '@/components/layout/navigationConfig';
import { RoleSwitcher } from '@/components/layout/RoleSwitcher';
import { cn } from '@/lib/cn';

export const MobileBottomNav: React.FC = () => {
  const { user, logout } = useAuth();
  const { activeRole, isDayScholar } = useRole();
  const { canInstall, installApp } = usePwaInstall();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState('');
  const debouncedDrawerQuery = useDebounce(drawerQuery, 150);

  const { primaryTabs, moreItems } = getNavigationForActiveRole(activeRole, isDayScholar);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const initials = (user?.fullName ?? 'H')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const groupedMore = useMemo(() => {
    const q = debouncedDrawerQuery.trim().toLowerCase();
    const filtered = !q
      ? moreItems
      : moreItems.filter(
          (i) => i.label.toLowerCase().includes(q) || i.section.toLowerCase().includes(q)
        );
    const groups: { section: string; items: NavItem[] }[] = [];
    for (const item of filtered) {
      let existing = groups.find((g) => g.section === item.section);
      if (!existing) {
        existing = { section: item.section, items: [] };
        groups.push(existing);
      }
      existing.items.push(item);
    }
    return groups;
  }, [moreItems, debouncedDrawerQuery]);

  return (
    <>
      {/* Native Frosted Bottom Tab Bar (Phones & Tablets < lg) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E8F0] px-2 pt-1.5 shadow-[0_-4px_20px_rgba(9,13,22,0.06)] no-print"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-around max-w-2xl mx-auto gap-1">
          {primaryTabs.slice(0, 4).map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.path}
                to={tab.path}
                className={({ isActive }) =>
                  cn(
                    'flex-1 min-w-0 py-1 flex flex-col items-center justify-center rounded-2xl transition-all active:scale-90',
                    isActive ? 'text-[#0A192F]' : 'text-[#475569]'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={cn(
                        'w-10 h-7 rounded-full flex items-center justify-center transition-all',
                        isActive ? 'bg-[#0A192F] text-white shadow-sm' : 'text-[#475569]'
                      )}
                    >
                      <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2.4 : 1.9} />
                    </div>
                    <span
                      className={cn(
                        'text-[10px] mt-1 truncate max-w-[74px] leading-none',
                        isActive ? 'font-extrabold text-[#090D16]' : 'font-semibold text-[#475569]'
                      )}
                    >
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex-1 min-w-0 py-1 flex flex-col items-center justify-center rounded-2xl text-[#475569] active:scale-90 transition-all cursor-pointer"
          >
            <div className="w-10 h-7 rounded-full flex items-center justify-center bg-[#F8FAFC] border border-[#E2E8F0]">
              <LayoutGrid className="w-[17px] h-[17px] text-[#0A192F]" strokeWidth={2} />
            </div>
            <span className="text-[10px] mt-1 font-semibold text-[#475569] leading-none">
              All Apps
            </span>
          </button>
        </div>
      </nav>

      {/* Native Rounded-Top App Launcher Bottom Sheet (Portaled to document.body) */}
      {drawerOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#090D16]/70 backdrop-blur-sm flex items-end animate-fade-in no-print"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full max-w-2xl mx-auto bg-white rounded-t-3xl h-[88vh] flex flex-col shadow-2xl animate-sheet-up overflow-hidden"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Grab handle */}
            <div className="flex justify-center pt-2.5 pb-1 bg-[#0A192F]">
              <span className="w-10 h-1 rounded-full bg-white/30" />
            </div>

            {/* Profile Card Header */}
            <div className="px-4 pb-4 pt-2 bg-[#0A192F] text-white space-y-3 shrink-0">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white text-[#0A192F] font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold truncate">{user?.fullName ?? 'Campus Member'}</p>
                    <p className="font-mono text-[10px] text-slate-300 truncate mt-0.5">
                      {user?.studentProfile?.rollNo ?? user?.employeeCode ?? user?.email} • {ROLE_LABELS[activeRole]}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 shrink-0"
                  aria-label="Close app launcher"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <RoleSwitcher darkSurface />
                {canInstall && (
                  <button
                    type="button"
                    onClick={() => installApp()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#0A192F] text-[11px] font-extrabold active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" /> Install App
                  </button>
                )}
              </div>
            </div>

            {/* Instant Search */}
            <div className="p-3 border-b border-[#E2E8F0] bg-[#F8FAFC] shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={drawerQuery}
                  onChange={(e) => setDrawerQuery(e.target.value)}
                  placeholder="Search attendance, fees, mess, hostel..."
                  className="w-full h-11 pl-10 pr-3 rounded-2xl border border-[#E2E8F0] bg-white text-base sm:text-xs text-[#090D16] focus:outline-none focus:border-[#0A192F]"
                />
              </div>
            </div>

            {/* 3-Column Native App Icon Tile Grid */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {groupedMore.length === 0 ? (
                <p className="text-xs text-[#475569] text-center py-8">No matching campus apps found.</p>
              ) : (
                groupedMore.map((group) => (
                  <div key={group.section} className="space-y-2.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#475569]">
                      {group.section}
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.path}
                            type="button"
                            onClick={() => {
                              setDrawerOpen(false);
                              setDrawerQuery('');
                              navigate(item.path);
                            }}
                            className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#0A192F] active:scale-95 transition-all cursor-pointer"
                          >
                            <div className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] shadow-sm text-[#0A192F] flex items-center justify-center">
                              <Icon className="w-5 h-5" strokeWidth={2} />
                            </div>
                            <span className="text-[10px] font-bold text-[#090D16] text-center leading-tight line-clamp-2">
                              {item.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Sign Out */}
            <div className="p-3.5 border-t border-[#E2E8F0] bg-white shrink-0">
              <button
                type="button"
                onClick={async () => {
                  setDrawerOpen(false);
                  await logout();
                  navigate('/login');
                }}
                className="w-full h-12 rounded-2xl bg-[#090D16] text-white text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out of HIET Campus</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
