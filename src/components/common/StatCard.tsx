import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/cn';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  iconColor?: string;
  badge?: string;
  badgeColor?: 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';
  onClick?: () => void;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  iconColor,
  badge,
  badgeColor = 'blue',
  onClick,
  className = ''
}) => {
  const badgeVariantMap = {
    blue: 'info',
    emerald: 'success',
    amber: 'warning',
    rose: 'destructive',
    slate: 'secondary',
  } as const;

  return (
    <Card
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      } : undefined}
      className={cn(
        'p-3.5 sm:p-4 bg-white border-slate-200/90 shadow-2xs',
        onClick && 'cursor-pointer hover:border-[#0f2942]/60 hover:shadow-md hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f2942]',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider block leading-tight">
          {label}
        </span>
        {Icon && (
          <div
            className={cn(
              'w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/80 text-[#0f2942] flex items-center justify-center shrink-0',
              iconColor
            )}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2 mt-2.5">
        <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0f2942] tracking-tight font-mono">
          {value}
        </div>
        {badge && (
          <Badge variant={badgeVariantMap[badgeColor]} className="text-[10px] px-2 py-0.5">
            {badge}
          </Badge>
        )}
      </div>

      {subtext && (
        <div className="mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-500 truncate">
          {subtext}
        </div>
      )}
    </Card>
  );
};
