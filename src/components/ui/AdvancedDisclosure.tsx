import React, { useId, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';

interface AdvancedDisclosureProps {
  label?: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}

/** Keeps forms and screens simple by hiding secondary options until expanded. */
export const AdvancedDisclosure: React.FC<AdvancedDisclosureProps> = ({
  label = 'Advanced options',
  summary,
  defaultOpen = false,
  children,
  className,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div className={cn('rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] overflow-hidden', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-100/80 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 text-xs font-bold text-[#090D16]">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#0A192F]" />
          <span>{label}</span>
          {!open && summary && (
            <span className="font-normal text-[11px] text-[#475569] hidden sm:inline">• {summary}</span>
          )}
        </span>
        <ChevronDown
          className={cn(
            'w-4 h-4 text-[#475569] transition-transform duration-150 shrink-0',
            open && 'rotate-180'
          )}
        />
      </button>
      {open && (
        <div id={panelId} className="px-3.5 pb-3.5 pt-2 border-t border-[#E2E8F0] bg-white">
          {children}
        </div>
      )}
    </div>
  );
};
