import React, { useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { LayoutGrid, Search } from 'lucide-react';
import { ROLE_LABELS, type AppRole } from '@/config/constants';
import { useRole } from '@/context/RoleContext';
import { useDebounce } from '@/hooks/useDebounce';
import { getNavigationForActiveRole, type NavItem } from '@/components/layout/navigationConfig';
import { BottomSheetDrawer } from '@/components/reels/BottomSheetDrawer';
import { FilterChips } from '@/components/ui/FilterChips';
import type { ReelSlideDef } from '@/components/reels/types';
import { cn } from '@/lib/cn';

interface BottomTabSpec {
  label: string;
  slideIndex: number;
  icon: LucideIcon;
}

function pickBottomTabs(slides: ReelSlideDef[], role: AppRole, isHosteler: boolean): BottomTabSpec[] {
  // Always map directly to real slide indices so every bottom tab snaps smoothly
  const byId = (id: string) => slides.findIndex((s) => s.id === id);

  if (role === 'student') {
    const base: BottomTabSpec[] = [
      { label: 'Home', slideIndex: Math.max(0, byId('student-pulse')), icon: slides[0]?.icon ?? LayoutGrid },
      { label: 'Scan QR', slideIndex: Math.max(0, byId('student-qr-scan')), icon: slides[1]?.icon ?? LayoutGrid },
      { label: 'Attendance', slideIndex: Math.max(0, byId('student-attendance-risk')), icon: slides[2]?.icon ?? LayoutGrid },
    ];
    if (isHosteler && byId('student-hostel') >= 0) {
      base.push({
        label: 'Hostel',
        slideIndex: byId('student-hostel'),
        icon: slides[byId('student-hostel')].icon,
      });
    } else if (byId('student-digital-id') >= 0) {
      base.push({
        label: 'ID Card',
        slideIndex: byId('student-digital-id'),
        icon: slides[byId('student-digital-id')].icon,
      });
    }
    return base;
  }

  // All other roles: first up to 4 real slides cleanly mapped
  const shortOverrides: Partial<Record<AppRole, string[]>> = {
    faculty: ['Home', 'Live QR', 'Defaulters', 'Bonus'],
    class_incharge: ['Home', 'Live QR', 'Defaulters', 'Bonus'],
    hod: ['Pulse', 'Classes', 'Defaulters', 'Syllabus'],
    warden: ['Summary', 'Roll Call', 'Out-Pass', 'Mess'],
    md: ['Pulse', 'Zones', 'Depts', 'Broadcast'],
    principal: ['Pulse', 'Zones', 'Depts', 'Broadcast'],
    admin: ['Overview', 'Roles', 'CSV / ID', 'Setup'],
    security_guard: ['Scan QR', 'Audit Log', 'Visitors'],
    library_staff: ['OPAC', 'No-Dues'],
    parent: ['Attend', 'Marks/Fee', 'Bus'],
  };
  const labels = shortOverrides[role] ?? [];
  return slides.slice(0, 4).map((s, idx) => ({
    label: labels[idx] ?? s.shortLabel,
    slideIndex: idx,
    icon: s.icon,
  }));
}

interface AllModulesJumpDrawerProps {
  slides: ReelSlideDef[];
  activeIndex: number;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onJumpToSlide: (index: number) => void;
  onOpenModule: (path: string, title: string) => void;
}

/**
 * Clean fixed Pure White Mobile Bottom Navigation Bar (< lg) with 4 role-scoped
 * snap-jump tabs + persistent "Services" button opening the full searchable module sheet.
 */
export const AllModulesJumpDrawer: React.FC<AllModulesJumpDrawerProps> = ({
  slides,
  activeIndex,
  isOpen,
  onOpen,
  onClose,
  onJumpToSlide,
  onOpenModule,
}) => {
  const { activeRole, isDayScholar, isHosteler } = useRole();
  const [query, setQuery] = useState('');
  const [sectionFilter, setSectionFilter] = useState('ALL');
  const debouncedQuery = useDebounce(query, 150);

  const tabs = useMemo(
    () => pickBottomTabs(slides, activeRole, isHosteler),
    [slides, activeRole, isHosteler]
  );

  const uniqueModules = useMemo(() => {
    const plan = getNavigationForActiveRole(activeRole, isDayScholar);
    const all = [...plan.primaryTabs, ...plan.moreItems];
    const seen = new Set<string>();
    const unique: NavItem[] = [];
    for (const item of all) {
      if (item.path === '/app/dashboard' || item.path === '/app/command-center') continue;
      if (seen.has(item.path)) continue;
      seen.add(item.path);
      unique.push(item);
    }
    return unique;
  }, [activeRole, isDayScholar]);

  const sectionChips = useMemo(() => {
    const sections = Array.from(new Set(uniqueModules.map((m) => m.section)));
    return [
      { value: 'ALL', label: 'All', count: uniqueModules.length },
      ...sections.map((sec) => ({
        value: sec,
        label: sec,
        count: uniqueModules.filter((m) => m.section === sec).length,
      })),
    ];
  }, [uniqueModules]);

  const groupedModules = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const filtered = uniqueModules.filter((i) => {
      if (sectionFilter !== 'ALL' && i.section !== sectionFilter) return false;
      return !q || i.label.toLowerCase().includes(q) || i.section.toLowerCase().includes(q);
    });

    const groups: { section: string; items: NavItem[] }[] = [];
    for (const item of filtered) {
      let grp = groups.find((g) => g.section === item.section);
      if (!grp) {
        grp = { section: item.section, items: [] };
        groups.push(grp);
      }
      grp.items.push(item);
    }
    return groups;
  }, [uniqueModules, debouncedQuery, sectionFilter]);

  return (
    <>
      {/* Clean Bottom Navigation Bar (Mobile & Tablet < lg) */}
      <nav
        aria-label="Primary Campus Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 px-1.5 pt-0 no-print"
        style={{ paddingBottom: 'max(0.45rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-around max-w-xl mx-auto gap-0.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = !isOpen && activeIndex === tab.slideIndex;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => onJumpToSlide(tab.slideIndex)}
                aria-current={active ? 'step' : undefined}
                className="relative flex-1 min-w-0 pt-2 pb-1 flex flex-col items-center justify-center rounded-xl transition-all active:scale-90"
              >
                {active && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] rounded-full bg-[#0A192F] dark:bg-white"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(
                    'w-9 h-7 rounded-full flex items-center justify-center transition-colors',
                    active
                      ? 'bg-[#0A192F] text-white dark:bg-white/10 dark:text-white'
                      : 'text-[#64748B] dark:text-slate-400'
                  )}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.75} />
                </span>
                <span
                  className={cn(
                    'text-[10px] mt-1 truncate max-w-[70px] leading-none',
                    active
                      ? 'font-semibold text-[#0A192F] dark:text-white'
                      : 'font-normal text-[#64748B] dark:text-slate-400'
                  )}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onOpen}
            aria-current={isOpen ? 'page' : undefined}
            className="relative flex-1 min-w-0 pt-2 pb-1 flex flex-col items-center justify-center rounded-xl transition-all active:scale-90"
            aria-label="Open All Campus Services"
          >
            {isOpen && (
              <span
                className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] rounded-full bg-[#0A192F] dark:bg-white"
                aria-hidden="true"
              />
            )}
            <span
              className={cn(
                'w-9 h-7 rounded-full flex items-center justify-center transition-colors',
                isOpen
                  ? 'bg-[#0A192F] text-white dark:bg-white/10 dark:text-white'
                  : 'text-[#64748B] dark:text-slate-400'
              )}
            >
              <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={isOpen ? 2.2 : 1.75} />
            </span>
            <span
              className={cn(
                'text-[10px] mt-1 leading-none',
                isOpen
                  ? 'font-semibold text-[#0A192F] dark:text-white'
                  : 'font-normal text-[#64748B] dark:text-slate-400'
              )}
            >
              Services
            </span>
          </button>
        </div>
      </nav>

      {/* Categorized Full-Height Services & Module Search Sheet */}
      <BottomSheetDrawer
        isOpen={isOpen}
        onClose={onClose}
        title="Campus Services & Modules"
        subtitle={`${ROLE_LABELS[activeRole]} • Jump to any slide or module`}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-5">
          {/* Search Filter + Category Chips */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search timetable, PYQs, bus, canteen, fees, library..."
                className="w-full h-11 pl-9 pr-3 rounded-xl border border-[#E2E8F0] bg-white text-base sm:text-xs text-[#090D16] focus:outline-none focus:border-[#1D3B66]"
              />
            </div>
            <FilterChips
              ariaLabel="Filter campus service categories"
              value={sectionFilter}
              onChange={setSectionFilter}
              options={sectionChips}
            />
          </div>

          {/* Quick Jump Slides */}
          <div className="space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#475569]">
              Feed Slides ({slides.length})
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {slides.map((slide, idx) => {
                const Icon = slide.icon;
                const active = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToSlide(idx);
                    }}
                    className={cn(
                      'p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all active:scale-95',
                      active
                        ? 'bg-[#0A192F] text-white border-[#0A192F]'
                        : 'bg-white text-[#090D16] border-[#E2E8F0] hover:border-[#0A192F]'
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0 opacity-85" />
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] opacity-70">
                        Slide {String(idx + 1).padStart(2, '0')}
                      </p>
                      <p className="text-[11px] font-extrabold truncate">{slide.shortLabel}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Categorized Campus Modules */}
          {groupedModules.map((group) => (
            <div key={group.section} className="space-y-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#475569]">
                {group.section}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenModule(item.path, item.label);
                      }}
                      className="flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border border-[#E2E8F0] bg-white hover:border-[#0A192F] active:scale-95 transition-all"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0A192F] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[10px] font-bold text-[#090D16] text-center leading-tight line-clamp-2">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </BottomSheetDrawer>
    </>
  );
};
