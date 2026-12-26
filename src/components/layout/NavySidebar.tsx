import React, { useMemo } from 'react';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, ChevronRight, GraduationCap } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { getNavigationForActiveRole, type NavItem } from '@/components/layout/navigationConfig';
import { cn } from '@/lib/cn';

interface NavySidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const NavySidebar: React.FC<NavySidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const { user } = useAuth();
  const { activeRole, isDayScholar } = useRole();

  const groupedSections = useMemo(() => {
    const { primaryTabs, moreItems } = getNavigationForActiveRole(activeRole, isDayScholar);
    const allItems = [...primaryTabs, ...moreItems];
    const groups: { section: string; items: NavItem[] }[] = [];
    for (const item of allItems) {
      let existing = groups.find((g) => g.section === item.section);
      if (!existing) {
        existing = { section: item.section, items: [] };
        groups.push(existing);
      }
      existing.items.push(item);
    }
    return groups;
  }, [activeRole, isDayScholar]);

  const initials = (user?.fullName ?? 'H')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <aside
      className={cn(
        'hidden lg:flex flex-col fixed top-0 bottom-0 left-0 z-40 bg-[#0A192F] text-white border-r border-white/10 transition-all duration-200 no-print',
        collapsed ? 'w-[76px]' : 'w-64'
      )}
    >
      {/* Institutional Brand */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="keep-light w-9 h-9 rounded-xl bg-white text-[#0A192F] flex items-center justify-center shrink-0 shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-extrabold tracking-tight text-white truncate">HIET CAMPUS</div>
              <div className="text-[10px] text-slate-300 truncate">Shahpur • HPTU ERP</div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Member Strip */}
      {user && (
        <div
          className={cn(
            'border-b border-white/10 bg-[#090D16]/45 flex items-center gap-2.5 shrink-0',
            collapsed ? 'p-3 justify-center' : 'px-4 py-3'
          )}
        >
          <div className="w-8 h-8 rounded-lg bg-[#172A46] border border-white/20 text-[11px] font-extrabold flex items-center justify-center shrink-0">
            {initials}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">{user.fullName}</div>
              <div className="font-mono text-[10px] text-slate-300 truncate mt-0.5">
                {user.studentProfile?.rollNo ?? user.employeeCode ?? user.email}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grouped Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {groupedSections.map((group) => (
          <div key={group.section} className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                {group.section}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all',
                      isActive
                        ? 'bg-[#1D3B66] text-white shadow-sm border border-white/15'
                        : 'text-slate-300 hover:text-white hover:bg-white/10',
                      collapsed && 'justify-center px-0'
                    )
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      {!collapsed && (
        <div className="p-3 border-t border-white/10 text-[10px] text-slate-400 text-center shrink-0">
          HIET Shahpur • Engineered by Orbinq
        </div>
      )}
    </aside>
  );
};
