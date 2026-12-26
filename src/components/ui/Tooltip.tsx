import React, { useId, useState } from 'react';
import { cn } from '@/lib/cn';

interface TooltipProps {
  label: string;
  children: React.ReactNode;
  side?: 'top' | 'bottom';
  className?: string;
}

/**
 * Lightweight accessible tooltip for icon & action buttons (hover + keyboard focus).
 * Hidden on touch-only pointers to avoid sticky tooltips after tapping.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  label,
  children,
  side = 'bottom',
  className,
}) => {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <span
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span aria-describedby={open ? id : undefined} className="inline-flex">
        {children}
      </span>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            'pointer-events-none hidden sm:block absolute left-1/2 -translate-x-1/2 z-[95] px-2.5 py-1 rounded-lg bg-[#090D16] text-white text-[10px] font-bold whitespace-nowrap shadow-lg border border-white/10 animate-fade-in',
            side === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          )}
        >
          {label}
        </span>
      )}
    </span>
  );
};
