import React, { useState } from 'react';
import { Check, ChevronDown, Shield } from 'lucide-react';
import { ROLE_LABELS } from '@/config/constants';
import { useRole } from '@/context/RoleContext';
import { Modal } from '@/components/ui/Primitives';

interface RoleSwitcherProps {
  darkSurface?: boolean;
  compact?: boolean;
}

export const RoleSwitcher: React.FC<RoleSwitcherProps> = ({
  darkSurface = false,
  compact = false,
}) => {
  const { availableRoles, activeRoleAssignment, switchActiveRole } = useRole();
  const [sheetOpen, setSheetOpen] = useState(false);

  const activeLabel = activeRoleAssignment ? ROLE_LABELS[activeRoleAssignment.role] : 'Member';

  if (availableRoles.length <= 1) {
    if (compact) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-300 leading-none">
          {activeLabel}
        </span>
      );
    }
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
          darkSurface
            ? 'bg-white/10 text-white border-white/20'
            : 'bg-[#F8FAFC] text-[#090D16] border-[#E2E8F0]'
        }`}
      >
        <Shield className="w-3 h-3 shrink-0" />
        <span className="truncate max-w-[120px] sm:max-w-none">{activeLabel}</span>
      </div>
    );
  }

  return (
    <>
      {/* Desktop inline select (>= lg) */}
      <div className="hidden lg:inline-flex relative items-center">
        <select
          aria-label="Switch Active Role"
          value={activeRoleAssignment?.id ?? ''}
          onChange={(e) => switchActiveRole(e.target.value)}
          className="appearance-none pr-7 pl-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer focus:outline-none transition-colors bg-[#0A192F] text-white border-[#0A192F] hover:bg-[#172A46]"
        >
          {availableRoles.map((r) => {
            const scope =
              r.hostelName ?? r.classLabel ?? (r.departmentCode ? `${r.departmentCode} Dept` : '');
            return (
              <option key={r.id} value={r.id} className="bg-white text-[#090D16]">
                {ROLE_LABELS[r.role]}
                {scope ? ` • ${scope}` : ''}
              </option>
            );
          })}
        </select>
        <ChevronDown className="w-3.5 h-3.5 text-white/80 pointer-events-none absolute right-2" />
      </div>

      {/* Mobile & Tablet trigger opening portaled Bottom Sheet (< lg) */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className={`lg:hidden inline-flex items-center gap-1 rounded-full font-bold active:scale-95 transition-all cursor-pointer ${
          compact
            ? 'text-[10px] text-emerald-300 leading-none py-0.5'
            : darkSurface
            ? 'px-2.5 py-1.5 text-[11px] border bg-white/15 text-white border-white/25'
            : 'px-2.5 py-1.5 text-[11px] border bg-[#0A192F] text-white border-[#0A192F]'
        }`}
        aria-label="Open Role Switcher"
      >
        <span className="truncate max-w-[140px] sm:max-w-[200px]">{activeLabel}</span>
        <ChevronDown className="w-3 h-3 shrink-0 opacity-85" />
      </button>

      <Modal
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Switch Active Workspace Role"
        subtitle="Switch scoped views instantly without signing out"
      >
        <div className="space-y-2">
          {availableRoles.map((r) => {
            const isSelected = r.id === activeRoleAssignment?.id;
            const scope =
              r.hostelName ??
              r.classLabel ??
              (r.departmentCode ? `${r.departmentCode} Department` : 'Institutional Scope');
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  switchActiveRole(r.id);
                  setSheetOpen(false);
                }}
                className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 active:scale-[0.98] transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0A192F] text-white border-[#0A192F] shadow-sm'
                    : 'bg-[#F8FAFC] text-[#090D16] border-[#E2E8F0] hover:border-[#0A192F]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-extrabold">{ROLE_LABELS[r.role]}</p>
                  <p
                    className={`text-[11px] mt-0.5 truncate ${
                      isSelected ? 'text-slate-300' : 'text-[#475569]'
                    }`}
                  >
                    {scope}
                  </p>
                </div>
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                    isSelected
                      ? 'keep-light bg-white text-[#0A192F] border-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </span>
              </button>
            );
          })}
        </div>
      </Modal>
    </>
  );
};
