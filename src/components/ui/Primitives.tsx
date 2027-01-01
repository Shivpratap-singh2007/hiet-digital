import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, Inbox, X } from 'lucide-react';
import { cn } from '@/lib/cn';

/* -------------------------------------------------------------------------- */
/* Button                                                                     */
/* -------------------------------------------------------------------------- */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'dark' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  onClick,
  ...props
}) => {
  const variants = {
    primary: 'bg-[#172A46] hover:bg-[#1D3B66] text-white border border-transparent shadow-sm',
    dark: 'bg-[#090D16] hover:bg-[#0A192F] text-white border border-transparent shadow-sm',
    outline: 'bg-white hover:bg-[#F8FAFC] text-[#090D16] border border-[#E2E8F0] hover:border-[#0A192F]/40',
    ghost: 'bg-transparent hover:bg-slate-100 text-[#334155] hover:text-[#090D16]',
    danger: 'bg-[#DC2626] hover:bg-red-700 text-white border border-transparent',
  };

  const sizes = {
    sm: 'min-h-[36px] sm:min-h-0 sm:h-8 px-3 py-1.5 sm:py-0 text-[11px] rounded-xl sm:rounded-lg',
    md: 'min-h-[44px] sm:min-h-0 sm:h-9 px-4 py-2 sm:py-0 text-xs rounded-xl',
    lg: 'min-h-[48px] sm:h-11 px-5 text-sm rounded-2xl sm:rounded-xl',
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Tactile haptic micro-feedback on supported mobile devices (respecting reduced-motion)
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      typeof window !== 'undefined' &&
      !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      navigator.vibrate(8);
    }
    onClick?.(e);
  };

  return (
    <button
      data-btn-variant={variant}
      onClick={handleClick}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-bold transition-[transform,colors,opacity] duration-150 active:scale-[0.96] disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3B66] focus-visible:ring-offset-1',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

/* -------------------------------------------------------------------------- */
/* Card                                                                       */
/* -------------------------------------------------------------------------- */
export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div
    className={cn('bg-white border border-[#E2E8F0] rounded-2xl shadow-sm', className)}
    {...props}
  >
    {children}
  </div>
);

/* -------------------------------------------------------------------------- */
/* Semantic Status Badge (Small Pill Only)                                    */
/* -------------------------------------------------------------------------- */
interface BadgeProps {
  children: React.ReactNode;
  tone?: 'navy' | 'black' | 'neutral' | 'safe' | 'pending' | 'critical';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({ children, tone = 'neutral', className }) => {
  const tones = {
    navy: 'bg-[#0A192F] text-white border-[#0A192F]',
    black: 'bg-[#090D16] text-white border-[#090D16]',
    neutral: 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]',
    safe: 'bg-emerald-50 text-[#059669] border-emerald-200',
    pending: 'bg-amber-50 text-[#D97706] border-amber-200',
    critical: 'bg-red-50 text-[#DC2626] border-red-200',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold border whitespace-nowrap',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* Form Inputs (16px on phones to stop iOS Safari auto-zoom)                  */
/* -------------------------------------------------------------------------- */
export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className, ...props }) => (
  <input
    className={cn(
      'w-full h-11 sm:h-10 px-3.5 rounded-xl border border-[#E2E8F0] bg-white text-base sm:text-xs text-[#090D16] placeholder:text-slate-400 focus:outline-none focus:border-[#172A46] focus:ring-2 focus:ring-[#172A46]/15 transition-colors',
      className
    )}
    {...props}
  />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ className, children, ...props }) => (
  <select
    className={cn(
      'w-full h-11 sm:h-10 px-3 rounded-xl border border-[#E2E8F0] bg-white text-base sm:text-xs font-semibold text-[#090D16] focus:outline-none focus:border-[#172A46] focus:ring-2 focus:ring-[#172A46]/15',
      className
    )}
    {...props}
  >
    {children}
  </select>
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className, ...props }) => (
  <textarea
    className={cn(
      'w-full min-h-[96px] sm:min-h-[84px] p-3 rounded-xl border border-[#E2E8F0] bg-white text-base sm:text-xs text-[#090D16] placeholder:text-slate-400 focus:outline-none focus:border-[#172A46] focus:ring-2 focus:ring-[#172A46]/15',
      className
    )}
    {...props}
  />
);

export const FormFieldError: React.FC<{ message?: string | null; id?: string }> = ({ message, id }) => {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="mt-1.5 text-[11px] font-semibold text-[#DC2626] flex items-center gap-1"
    >
      <AlertTriangle className="w-3 h-3 shrink-0" />
      <span>{message}</span>
    </p>
  );
};

/* -------------------------------------------------------------------------- */
/* Page Header (Compact on mobile, executive on desktop)                      */
/* -------------------------------------------------------------------------- */
export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 pb-3 sm:pb-4 mb-4 sm:mb-5 border-b border-[#E2E8F0]">
    <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <h1 className="text-lg sm:text-2xl font-extrabold text-[#090D16] tracking-tight leading-snug">
          {title}
        </h1>
        {badge && <Badge tone="navy">{badge}</Badge>}
      </div>
      {subtitle && (
        <p className="text-[11px] sm:text-xs text-[#475569] mt-0.5 sm:mt-1 leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {actions && (
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap shrink-0 pb-0.5 sm:pb-0">
        {actions}
      </div>
    )}
  </div>
);

/* -------------------------------------------------------------------------- */
/* Stat Card (Tabular numerals + crisp mobile density)                        */
/* -------------------------------------------------------------------------- */
export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  tone?: 'navy' | 'black' | 'safe' | 'pending' | 'critical';
  badge?: string;
  onClick?: () => void;
}> = ({ label, value, subtext, icon: Icon, tone = 'navy', badge, onClick }) => {
  const badgeTone = tone === 'safe' || tone === 'pending' || tone === 'critical' ? tone : 'neutral';

  return (
    <Card
      onClick={onClick}
      className={cn(
        'p-3.5 sm:p-4 flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-150 active:scale-[0.99] min-w-0',
        onClick && 'cursor-pointer hover:border-[#172A46] hover:shadow-md'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#475569] leading-tight">
          {label}
        </span>
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0A192F] flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </div>
      </div>
      <div className="mt-2 sm:mt-2.5 flex flex-wrap items-baseline justify-between gap-1.5 min-w-0">
        <span className="font-mono text-lg sm:text-2xl font-extrabold text-[#090D16] tracking-tight tabular-nums break-words">
          {value}
        </span>
        {badge && <Badge tone={badgeTone}>{badge}</Badge>}
      </div>
      {subtext && (
        <div className="mt-2 pt-2 border-t border-slate-100 text-[10px] sm:text-[11px] text-[#475569] truncate">
          {subtext}
        </div>
      )}
    </Card>
  );
};

/* -------------------------------------------------------------------------- */
/* Modal (Native Bottom Sheet on Phones, Centered Dialog on Tablet/Desktop)   */
/* -------------------------------------------------------------------------- */
export const Modal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ isOpen, onClose, title, subtitle, maxWidthClass = 'max-w-lg', children }) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[95] bg-[#090D16]/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className={cn(
          'bg-white border border-[#E2E8F0] rounded-t-3xl sm:rounded-2xl shadow-2xl w-full overflow-hidden animate-sheet-up sm:animate-none',
          maxWidthClass
        )}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#F8FAFC]">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        <div className="px-5 py-3.5 sm:py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#090D16] truncate">{title}</h2>
            {subtitle && <p className="text-[11px] text-[#475569] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#475569] hover:text-[#090D16] hover:bg-slate-200/70 shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 sm:p-5 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
};

/* -------------------------------------------------------------------------- */
/* Skeleton, Empty & Error States                                             */
/* -------------------------------------------------------------------------- */
export const SkeletonBlock: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse bg-slate-200/80 rounded-2xl', className)} aria-hidden="true" />
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <Card className="p-7 sm:p-8 text-center flex flex-col items-center justify-center max-w-md mx-auto my-4">
    <div className="w-11 h-11 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0A192F] flex items-center justify-center mb-3">
      <Inbox className="w-5 h-5" />
    </div>
    <h3 className="text-sm font-extrabold text-[#090D16]">{title}</h3>
    <p className="text-xs text-[#475569] mt-1 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </Card>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Unable to load module', message, onRetry }) => (
  <Card className="p-6 border-red-200 bg-white max-w-lg mx-auto my-4">
    <div className="flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
      <div className="flex-1">
        <h3 className="text-sm font-extrabold text-[#090D16]">{title}</h3>
        <p className="text-xs text-[#475569] mt-1">{message}</p>
        {onRetry && (
          <Button type="button" size="sm" variant="outline" onClick={onRetry} className="mt-3">
            Retry
          </Button>
        )}
      </div>
    </div>
  </Card>
);

/* -------------------------------------------------------------------------- */
/* Chart Plain-English Takeaway Summary                                       */
/* -------------------------------------------------------------------------- */
export const ChartSummary: React.FC<{ text: string; className?: string }> = ({ text, className }) => (
  <p
    role="note"
    className={cn(
      'rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[11px] leading-relaxed text-[#475569]',
      className
    )}
  >
    <span className="font-extrabold text-[#090D16]">Summary: </span>
    {text}
  </p>
);
