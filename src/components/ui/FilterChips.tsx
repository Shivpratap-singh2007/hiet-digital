import React from 'react';
import { cn } from '@/lib/cn';

export interface FilterChipOption {
  value: string;
  label: string;
  count?: number;
}

interface FilterChipsProps {
  options: readonly FilterChipOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  className?: string;
}

export const FilterChips: React.FC<FilterChipsProps> = ({
  options,
  value,
  onChange,
  ariaLabel = 'Filter results',
  className,
}) => (
  <div
    role="tablist"
    aria-label={ariaLabel}
    className={cn('flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5', className)}
  >
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={opt.value}
          role="tab"
          aria-selected={active}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer active:scale-95',
            active
              ? 'bg-[#0A192F] text-white border-[#0A192F] shadow-sm'
              : 'bg-white text-[#475569] border-[#E2E8F0] hover:border-[#0A192F] hover:text-[#090D16]'
          )}
        >
          <span>{opt.label}</span>
          {typeof opt.count === 'number' && (
            <span
              className={cn(
                'font-mono text-[10px] px-1.5 py-0.2 rounded-full',
                active ? 'bg-white/20 text-white' : 'bg-[#F8FAFC] text-[#475569]'
              )}
            >
              {opt.count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);
