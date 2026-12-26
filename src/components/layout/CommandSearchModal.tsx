import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Link2,
  LogOut,
  Moon,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRole } from '@/context/RoleContext';
import { useTheme } from '@/context/ThemeContext';
import { useDebounce } from '@/hooks/useDebounce';
import { getNavigationForActiveRole } from '@/components/layout/navigationConfig';
import { FilterChips } from '@/components/ui/FilterChips';
import { useToast } from '@/components/ui/ToastProvider';
import { Input, Modal } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

interface PaletteEntry {
  id: string;
  label: string;
  subtitle: string;
  kind: 'module' | 'action';
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

interface CommandSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenModule?: (path: string, title: string) => void;
  onStartTour?: () => void;
  onCopyLink?: () => void;
}

export const CommandSearchModal: React.FC<CommandSearchModalProps> = ({
  isOpen,
  onClose,
  onOpenModule,
  onStartTour,
  onCopyLink,
}) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { activeRole, isDayScholar } = useRole();
  const { isDark, toggleTheme } = useTheme();
  const { pushToast } = useToast();

  const [query, setQuery] = useState('');
  const [filterKind, setFilterKind] = useState('ALL');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const debouncedQuery = useDebounce(query, 120);

  const entries = useMemo<PaletteEntry[]>(() => {
    const plan = getNavigationForActiveRole(activeRole, isDayScholar);
    const seen = new Set<string>();
    const modules: PaletteEntry[] = [];
    for (const item of [...plan.primaryTabs, ...plan.moreItems]) {
      if (seen.has(item.path)) continue;
      seen.add(item.path);
      modules.push({
        id: `mod:${item.path}`,
        label: item.label,
        subtitle: item.section,
        kind: 'module',
        icon: item.icon,
        run: () => {
          if (onOpenModule && item.path !== '/app/dashboard') {
            onOpenModule(item.path, item.label);
          } else {
            navigate(item.path);
          }
        },
      });
    }

    const actions: PaletteEntry[] = [
      {
        id: 'act:theme',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Quick Action • Appearance',
        kind: 'action',
        icon: isDark ? Sun : Moon,
        run: toggleTheme,
      },
      {
        id: 'act:copy-link',
        label: 'Copy Deep Link to This Screen',
        subtitle: 'Quick Action • Share exact view',
        kind: 'action',
        icon: Link2,
        run: () => {
          if (onCopyLink) {
            onCopyLink();
          } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
            void navigator.clipboard.writeText(window.location.href);
            pushToast('Link Copied', 'Share this URL to open the exact same screen.', 'success');
          }
        },
      },
    ];

    if (onStartTour) {
      actions.push({
        id: 'act:tour',
        label: 'Replay Guided Onboarding Tour',
        subtitle: 'Quick Action • Help',
        kind: 'action',
        icon: Compass,
        run: onStartTour,
      });
    }

    if (activeRole === 'admin' || activeRole === 'principal') {
      actions.push({
        id: 'act:security',
        label: 'Active Devices, 2FA & Audit Log',
        subtitle: 'Quick Action • Admin Gateway',
        kind: 'action',
        icon: ShieldCheck,
        run: () => navigate('/app/admin-setup'),
      });
    }

    actions.push({
      id: 'act:logout',
      label: 'Sign Out',
      subtitle: 'Quick Action • Session',
      kind: 'action',
      icon: LogOut,
      run: () => {
        void logout().then(() => navigate('/login'));
      },
    });

    return [...actions, ...modules];
  }, [activeRole, isDayScholar, isDark, toggleTheme, onOpenModule, onStartTour, onCopyLink, navigate, logout, pushToast]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filterKind !== 'ALL' && entry.kind !== filterKind) return false;
      if (!q) return true;
      return (
        entry.label.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q)
      );
    });
  }, [entries, debouncedQuery, filterKind]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [debouncedQuery, filterKind, isOpen]);

  const closeAndReset = () => {
    setQuery('');
    setFilterKind('ALL');
    setSelectedIdx(0);
    onClose();
  };

  const executeEntry = (entry?: PaletteEntry) => {
    if (!entry) return;
    closeAndReset();
    entry.run();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeAndReset}
      title="Command Palette (Ctrl + K)"
      subtitle="Navigate any campus module or run quick actions without a mouse"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[selectedIdx]) {
                e.preventDefault();
                executeEntry(filtered[selectedIdx]);
              }
            }}
            placeholder="Jump to attendance, notices, dark mode, tour, link..."
            className="pl-10"
          />
        </div>

        <FilterChips
          ariaLabel="Command palette filter"
          value={filterKind}
          onChange={setFilterKind}
          options={[
            { value: 'ALL', label: 'All', count: entries.length },
            { value: 'action', label: 'Quick Actions', count: entries.filter((e) => e.kind === 'action').length },
            { value: 'module', label: 'Modules', count: entries.filter((e) => e.kind === 'module').length },
          ]}
        />

        <div className="max-h-80 overflow-y-auto space-y-1.5 pr-1">
          {filtered.length === 0 ? (
            <p className="text-xs text-[#475569] py-6 text-center">
              No authorized command matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => executeEntry(item)}
                  className={cn(
                    'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer',
                    selected
                      ? 'border-[#0A192F] bg-[#F8FAFC] shadow-sm'
                      : 'border-[#E2E8F0] hover:border-[#0A192F]'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors',
                        selected
                          ? 'bg-[#0A192F] text-white border-[#0A192F]'
                          : 'bg-[#F8FAFC] text-[#0A192F] border-[#E2E8F0]'
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#090D16] truncate">{item.label}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#475569]">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className={cn('w-4 h-4 shrink-0', selected ? 'text-[#0A192F]' : 'text-slate-300')} />
                </button>
              );
            })
          )}
        </div>
        <div className="hidden sm:flex items-center justify-between text-[10px] font-mono text-[#475569] pt-2 border-t border-[#E2E8F0]">
          <span>↑↓ Navigate • Enter Open • Esc Close</span>
          <span>Ctrl + K</span>
        </div>
      </div>
    </Modal>
  );
};
