import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, PanelLeftClose, PanelLeftOpen, WifiOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { APP_META, ROLE_LABELS } from '@/config/constants';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getNavigationForActiveRole, type NavItem } from '@/components/layout/navigationConfig';
import { CommandSearchModal } from '@/components/layout/CommandSearchModal';
import { TopRoleBar } from '@/components/reels/TopRoleBar';
import { AllModulesJumpDrawer } from '@/components/reels/AllModulesJumpDrawer';
import { BottomSheetDrawer } from '@/components/reels/BottomSheetDrawer';
import { ReelSlide } from '@/components/reels/ReelSlide';
import { DynamicModuleSheetContent } from '@/components/reels/moduleRegistry';
import { OnboardingTour, getOnboardingStorageKey } from '@/components/ui/OnboardingTour';
import { useToast } from '@/components/ui/ToastProvider';
import type { ReelRenderContext, ReelSlideDef } from '@/components/reels/types';
import { cn } from '@/lib/cn';

interface ReelsFeedContainerProps {
  deckKey: string;
  slides: ReelSlideDef[];
}

interface ActiveSheetState {
  title: string;
  subtitle?: string;
  content: React.ReactNode;
}

export const ReelsFeedContainer: React.FC<ReelsFeedContainerProps> = ({ deckKey, slides }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { activeRole, isDayScholar } = useRole();
  const isOnline = useOnlineStatus();

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const { pushToast } = useToast();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<ActiveSheetState | null>(null);

  const anyOverlayOpen = jumpOpen || commandOpen || tourOpen || Boolean(activeSheet);

  // Grouped campus modules right inside the desktop Deep Navy left sidebar
  const sidebarModuleGroups = useMemo(() => {
    const plan = getNavigationForActiveRole(activeRole, isDayScholar);
    const seen = new Set<string>();
    const groups: { section: string; items: NavItem[] }[] = [];
    for (const item of [...plan.primaryTabs, ...plan.moreItems]) {
      if (item.path === '/app/dashboard' || item.path === '/app/command-center') continue;
      if (seen.has(item.path)) continue;
      seen.add(item.path);
      let grp = groups.find((g) => g.section === item.section);
      if (!grp) {
        grp = { section: item.section, items: [] };
        groups.push(grp);
      }
      grp.items.push(item);
    }
    return groups;
  }, [activeRole, isDayScholar]);

  // Global Ctrl+K / Cmd+K shortcut inside Reels Workspace
  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  // Show onboarding tour once per role on first visit
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const seen = window.localStorage.getItem(getOnboardingStorageKey(activeRole));
    if (!seen) {
      const t = setTimeout(() => setTourOpen(true), 450);
      return () => clearTimeout(t);
    }
  }, [activeRole]);

  // Reset cleanly or jump to deep-linked ?slide=<id> when active role / deck changes
  useEffect(() => {
    setActiveSheet(null);
    setJumpOpen(false);
    const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
    const slideParam = params.get('slide');
    const targetIdx = slideParam
      ? Math.max(
          0,
          slides.findIndex((s, i) => s.id === slideParam || String(i) === slideParam)
        )
      : 0;
    setActiveIndex(targetIdx);
    if (scrollerRef.current) {
      const node = scrollerRef.current.querySelector<HTMLElement>(`[data-slide-index="${targetIdx}"]`);
      if (node && targetIdx > 0) {
        node.scrollIntoView({ behavior: 'auto', block: 'start' });
      } else {
        scrollerRef.current.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
    const modParam = params.get('module');
    if (modParam && modParam.startsWith('/app/')) {
      setActiveSheet({
        title: 'Shared Campus Module',
        subtitle: `${APP_META.name} • Deep Link`,
        content: <DynamicModuleSheetContent path={modParam} />,
      });
    }
  }, [deckKey]);

  // Keep URL query synced with active slide for instant shareable deep links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const slideId = slides[activeIndex]?.id;
    if (!slideId) return;
    const url = new URL(window.location.href);
    url.searchParams.set('slide', slideId);
    window.history.replaceState(null, '', url.toString());
  }, [activeIndex, slides]);

  const handleCopyDeepLink = useCallback(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (slides[activeIndex]?.id) {
      url.searchParams.set('slide', slides[activeIndex].id);
    }
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(url.toString());
      pushToast('Deep Link Copied', 'Send this URL so others open the exact same slide.', 'success');
    }
  }, [activeIndex, slides, pushToast]);

  // Synchronize activeIndex with touch swipes, mouse wheel, and sidebar jumps
  useEffect(() => {
    const container = scrollerRef.current;
    if (!container || slides.length === 0) return;

    const slideNodes = Array.from(container.querySelectorAll<HTMLElement>('[data-slide-index]'));
    if (slideNodes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            bestRatio = entry.intersectionRatio;
            const raw = entry.target.getAttribute('data-slide-index');
            if (raw !== null) bestIdx = Number(raw);
          }
        }
        if (bestIdx >= 0 && bestRatio >= 0.55) {
          setActiveIndex(bestIdx);
        }
      },
      { root: container, threshold: [0.55, 0.75, 0.95] }
    );

    slideNodes.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [deckKey, slides.length]);

  const goToSlide = useCallback(
    (index: number) => {
      const container = scrollerRef.current;
      const clamped = Math.max(0, Math.min(slides.length - 1, index));
      if (!container) return;
      const target = container.querySelector<HTMLElement>(`[data-slide-index="${clamped}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveIndex(clamped);
      }
    },
    [slides.length]
  );

  // Desktop ArrowUp / ArrowDown / PageUp / PageDown keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (anyOverlayOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        goToSlide(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        goToSlide(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, anyOverlayOpen, goToSlide]);

  const openModuleSheet = useCallback(
    (modulePath: string, title?: string) => {
      if (modulePath === '/app/hostel' && activeRole === 'student' && isDayScholar) {
        return;
      }
      if (modulePath === '/app/admin-setup' && activeRole === 'md') {
        return;
      }
      setActiveSheet({
        title: title ?? 'Campus Module',
        subtitle: `${APP_META.name} • Live Interactive Sheet`,
        content: <DynamicModuleSheetContent path={modulePath} />,
      });
    },
    [activeRole, isDayScholar]
  );

  const openCustomSheet = useCallback(
    (opts: { title: string; subtitle?: string; content: React.ReactNode }) => {
      setActiveSheet(opts);
    },
    []
  );

  const closeSheet = useCallback(() => setActiveSheet(null), []);

  const renderCtx: ReelRenderContext = useMemo(
    () => ({ goToSlide, openModuleSheet, openCustomSheet, closeSheet }),
    [goToSlide, openModuleSheet, openCustomSheet, closeSheet]
  );

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex bg-[#F8FAFC] relative">
      {/* Desktop Fixed Deep Navy Left Sidebar (Core Slides + Grouped Modules) */}
      <aside
        className={cn(
          'hidden lg:flex shrink-0 flex-col bg-[#0A192F] text-white border-r border-white/10 h-[100dvh] z-40 transition-all duration-200 no-print',
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <div
          className={cn(
            'h-[56px] border-b border-white/10 flex items-center shrink-0',
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4 gap-2'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="keep-light w-8 h-8 rounded-xl bg-white text-[#0A192F] font-extrabold text-sm flex items-center justify-center shrink-0">
              H
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="text-xs font-extrabold tracking-tight truncate">{APP_META.name}</p>
                <p className="text-[10px] text-slate-300 truncate">{ROLE_LABELS[activeRole]}</p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white shrink-0"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="p-2 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-4 no-scrollbar">
          {/* Core Feed Slides */}
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                Feed Slides
              </p>
            )}
            {slides.map((slide, idx) => {
              const Icon = slide.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  title={slide.title}
                  onClick={() => goToSlide(idx)}
                  className={cn(
                    'w-full rounded-xl flex items-center transition-all',
                    sidebarCollapsed ? 'justify-center py-2 px-2' : 'px-3 py-2 gap-2.5 text-left',
                    active
                      ? 'bg-[#1D3B66] text-white border border-white/15 shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                  )}
                >
                  {!sidebarCollapsed && (
                    <span
                      className={cn(
                        'font-mono text-[10px] font-extrabold w-4 shrink-0',
                        active ? 'text-white' : 'text-slate-400'
                      )}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  )}
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && (
                    <span className="text-xs font-bold truncate">{slide.shortLabel}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* All Campus Services Grouped Right Inside Sidebar */}
          {sidebarModuleGroups.map((group) => (
            <div key={group.section} className="space-y-1 pt-2 border-t border-white/10">
              {!sidebarCollapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                  {group.section}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.path}
                    type="button"
                    title={item.label}
                    onClick={() => openModuleSheet(item.path, item.label)}
                    className={cn(
                      'w-full rounded-xl flex items-center text-slate-300 hover:bg-white/10 hover:text-white transition-all',
                      sidebarCollapsed ? 'justify-center py-2 px-2' : 'px-3 py-1.5 gap-2.5 text-left'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                    {!sidebarCollapsed && (
                      <span className="text-[11px] font-semibold truncate">{item.label}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        <div className="p-3 border-t border-white/10">
          <div
            className={cn(
              'flex items-center gap-2 px-1',
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            )}
          >
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="text-[11px] font-bold truncate">{user?.fullName}</p>
                <p className="font-mono text-[9px] text-slate-400 truncate">
                  {user?.studentProfile?.rollNo ?? user?.employeeCode ?? ''}
                </p>
              </div>
            )}
            <button
              type="button"
              title="Sign out"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="p-2 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white shrink-0"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Uniform #F8FAFC Vertical Snap Feed */}
      <div className="flex-1 min-w-0 h-[100dvh] relative overflow-hidden bg-[#F8FAFC]">
        <TopRoleBar
          sidebarCollapsed={sidebarCollapsed}
          currentIndex={activeIndex}
          totalSlides={slides.length}
          currentTitle={slides[activeIndex]?.title}
          onOpenNotices={() => openModuleSheet('/app/notices', 'Official Notices & Broadcasts')}
          onOpenSos={() => openModuleSheet('/app/health-leave', 'Emergency SOS & Medical Leave')}
          onOpenCommandSearch={() => setCommandOpen(true)}
          onCopyDeepLink={handleCopyDeepLink}
          onStartTour={() => setTourOpen(true)}
        />

        {!isOnline && (
          <div className="fixed top-[calc(env(safe-area-inset-top)+60px)] left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-[#090D16] border border-amber-400/50 text-amber-300 text-[10px] font-bold flex items-center gap-1.5 shadow-lg">
            <WifiOff className="w-3 h-3" /> Offline Mode
          </div>
        )}

        <main
          ref={scrollerRef}
          aria-label={`${ROLE_LABELS[activeRole]} vertical snap deck`}
          className={cn(
            'h-[100dvh] w-full snap-y snap-mandatory scroll-smooth overscroll-y-contain no-scrollbar bg-[#F8FAFC]',
            anyOverlayOpen ? 'overflow-hidden' : 'overflow-y-scroll'
          )}
        >
          {slides.map((slide, idx) => (
            <ReelSlide key={slide.id} id={slide.id} index={idx} wide={slide.wide}>
              {slide.render(renderCtx)}
            </ReelSlide>
          ))}
        </main>

        <AllModulesJumpDrawer
          slides={slides}
          activeIndex={activeIndex}
          isOpen={jumpOpen}
          onOpen={() => setJumpOpen(true)}
          onClose={() => setJumpOpen(false)}
          onJumpToSlide={goToSlide}
          onOpenModule={openModuleSheet}
        />
      </div>

      {/* Isolated Slide-Up Bottom Sheet for Full Tables, Forms & Secondary Modules */}
      <BottomSheetDrawer
        isOpen={Boolean(activeSheet)}
        onClose={closeSheet}
        title={activeSheet?.title ?? ''}
        subtitle={activeSheet?.subtitle}
      >
        {activeSheet?.content}
      </BottomSheetDrawer>

      <CommandSearchModal
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
        onOpenModule={openModuleSheet}
        onStartTour={() => setTourOpen(true)}
        onCopyLink={handleCopyDeepLink}
      />

      <OnboardingTour
        role={activeRole}
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </div>
  );
};
