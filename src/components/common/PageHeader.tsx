import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { Badge } from '../ui/badge';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  active?: boolean;
}

interface PageHeaderProps {
  breadcrumbs?: BreadcrumbItem[];
  breadcrumb?: BreadcrumbItem[];
  title: string;
  description?: string;
  subtitle?: string;
  badge?: string | { label: string; variant?: string } | React.ReactNode;
  actions?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  breadcrumbs,
  breadcrumb,
  title,
  description,
  subtitle,
  badge,
  actions
}) => {
  const activeBreadcrumbs = breadcrumbs || breadcrumb;
  const activeDescription = description || subtitle;
  const badgeLabel =
    typeof badge === 'object' && badge !== null && 'label' in badge
      ? String((badge as { label: unknown }).label ?? '')
      : typeof badge === 'string'
      ? badge
      : null;

  return (
    <div className="space-y-3 mb-6">
      {/* Breadcrumbs */}
      {activeBreadcrumbs && activeBreadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 flex-wrap">
          <button
            type="button"
            onClick={activeBreadcrumbs[0]?.onClick}
            disabled={!activeBreadcrumbs[0]?.onClick}
            className="flex items-center gap-1 hover:text-[#0f2942] transition cursor-pointer disabled:cursor-default"
            aria-label="Home"
          >
            <Home className="w-3.5 h-3.5" />
          </button>
          {activeBreadcrumbs.map((crumb, idx) => (
            <React.Fragment key={idx}>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {crumb.active || !crumb.onClick ? (
                <span className="font-semibold text-[#0f2942] truncate">{crumb.label}</span>
              ) : (
                <button
                  type="button"
                  onClick={crumb.onClick}
                  className="hover:text-[#0f2942] transition truncate font-medium text-slate-500 cursor-pointer"
                >
                  {crumb.label}
                </button>
              )}
            </React.Fragment>
          ))}
        </nav>
      )}

      {/* Title & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="font-display text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#0f2942] tracking-tight">
              {title}
            </h1>
            {React.isValidElement(badge) ? (
              badge
            ) : badgeLabel ? (
              <Badge variant="info">{badgeLabel}</Badge>
            ) : null}
          </div>
          {activeDescription && (
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-3xl leading-relaxed">
              {activeDescription}
            </p>
          )}
        </div>

        {actions && (
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
