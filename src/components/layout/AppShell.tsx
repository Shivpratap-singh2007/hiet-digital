import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { APP_META } from '@/config/constants';
import { NavySidebar } from '@/components/layout/NavySidebar';
import { TopHeader } from '@/components/layout/TopHeader';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { CommandSearchModal } from '@/components/layout/CommandSearchModal';
import { ModuleErrorBoundary } from '@/components/ui/ModuleErrorBoundary';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useScrollRestoration } from '@/hooks/useScrollRestoration';
import { cn } from '@/lib/cn';

export const AppShell: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const location = useLocation();
  const isReelsDashboard = location.pathname === '/app/dashboard';
  useScrollRestoration(!isReelsDashboard);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (isReelsDashboard) {
    return (
      <div className="h-[100dvh] w-full overflow-hidden bg-[#090D16]">
        <Outlet />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#090D16] flex flex-col overflow-x-clip">
      <NavySidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div
        className={cn(
          'flex-1 flex flex-col min-w-0 transition-all duration-200',
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-64'
        )}
      >
        <TopHeader onOpenCommandSearch={() => setSearchOpen(true)} />

        {!isOnline && (
          <div className="bg-[#090D16] text-amber-300 px-4 py-2 text-[11px] font-bold flex items-center justify-center gap-2 no-print">
            <WifiOff className="w-3.5 h-3.5" />
            <span>You are offline — showing cached institutional shell. Attendance QR & live actions require network.</span>
          </div>
        )}

        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0A192F] focus:text-white focus:text-xs focus:font-bold"
        >
          Skip to main content
        </a>

        <main id="main-content" tabIndex={-1} className="flex-1 w-full max-w-7xl mx-auto px-3.5 py-4 sm:p-6 pb-28 lg:pb-8 min-w-0 focus:outline-none">
          <div key={location.pathname} className="animate-page-in">
            <ModuleErrorBoundary moduleName={location.pathname}>
              <Outlet />
            </ModuleErrorBoundary>
          </div>
        </main>

        <footer className="hidden sm:flex items-center justify-between gap-2 px-6 py-3 border-t border-[#E2E8F0] bg-white text-[11px] text-[#475569] mb-[66px] lg:mb-0 no-print">
          <span>
            <strong className="text-[#090D16]">{APP_META.name}</strong> • {APP_META.location}
          </span>
          <span>
            {APP_META.university} • {APP_META.vendor}
          </span>
        </footer>
      </div>

      <MobileBottomNav />

      <CommandSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};
