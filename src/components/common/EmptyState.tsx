import React from 'react';
import { LucideIcon, FileX2 } from 'lucide-react';
import { Card } from '../ui/card';
import { Button } from '../ui/button';
import { cn } from '../../lib/cn';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: LucideIcon;
  };
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = FileX2,
  title,
  description = 'Try adjusting your search or filters.',
  action,
  className = ''
}) => {
  return (
    <Card
      className={cn(
        'p-8 sm:p-12 text-center flex flex-col items-center justify-center max-w-lg mx-auto my-6',
        className
      )}
    >
      <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 text-[#0f2942]/70 flex items-center justify-center mb-4">
        <Icon className="w-6 h-6" />
      </div>

      <h3 className="font-display text-base font-bold text-[#0f2942] tracking-tight">
        {title}
      </h3>

      {description && (
        <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
          {description}
        </p>
      )}

      {action && (
        <Button
          type="button"
          onClick={action.onClick}
          className="mt-4"
        >
          {action.icon && <action.icon className="w-3.5 h-3.5" />}
          <span>{action.label}</span>
        </Button>
      )}
    </Card>
  );
};
