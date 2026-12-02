import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/cn';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-[#0f2942] focus:ring-offset-1 shrink-0',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-[#0f2942] text-white',
        secondary:
          'border-slate-200 bg-slate-100 text-slate-700',
        outline:
          'border-slate-200 bg-white text-slate-700',
        destructive:
          'border-rose-200 bg-rose-50 text-rose-700',
        success:
          'border-emerald-200 bg-emerald-50 text-emerald-700',
        warning:
          'border-amber-200 bg-amber-50 text-amber-700',
        info:
          'border-blue-200 bg-blue-50 text-[#0f2942]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };

