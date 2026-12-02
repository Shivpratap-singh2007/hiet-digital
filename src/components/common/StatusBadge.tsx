import React from 'react';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/cn';

export type StatusVariant = 
  | 'active' 
  | 'inactive' 
  | 'pending' 
  | 'under_review'
  | 'resolved' 
  | 'rejected' 
  | 'published' 
  | 'reported'
  | 'open'
  | 'completed'
  | 'warning'
  | 'draft'
  | 'disabled'
  | 'info';

interface StatusBadgeProps {
  status: string;
  variant?: StatusVariant;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  variant,
  className = ''
}) => {
  const normalized = (variant || status.toLowerCase().replace(/\s+/g, '_')) as StatusVariant;

  const badgeConfig: Record<string, { variant: 'success' | 'warning' | 'info' | 'destructive' | 'secondary'; dot: string }> = {
    active: { variant: 'success', dot: 'bg-emerald-500' },
    published: { variant: 'success', dot: 'bg-emerald-500' },
    resolved: { variant: 'success', dot: 'bg-emerald-500' },
    completed: { variant: 'success', dot: 'bg-emerald-500' },

    pending: { variant: 'warning', dot: 'bg-amber-500' },
    under_review: { variant: 'warning', dot: 'bg-amber-500' },
    warning: { variant: 'warning', dot: 'bg-amber-500' },

    open: { variant: 'info', dot: 'bg-[#0f2942]' },
    info: { variant: 'info', dot: 'bg-[#0f2942]' },

    rejected: { variant: 'destructive', dot: 'bg-rose-500' },
    reported: { variant: 'destructive', dot: 'bg-rose-500' },

    disabled: { variant: 'secondary', dot: 'bg-slate-400' },
    inactive: { variant: 'secondary', dot: 'bg-slate-400' },
    draft: { variant: 'secondary', dot: 'bg-slate-400' },
  };

  const config = badgeConfig[normalized] || { variant: 'secondary' as const, dot: 'bg-slate-400' };

  return (
    <Badge
      variant={config.variant}
      className={cn('capitalize', className)}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full', config.dot)} />
      <span>{status}</span>
    </Badge>
  );
};
