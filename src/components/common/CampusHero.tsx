import React, { useState } from 'react';
import { Building, ShieldCheck, MapPin } from 'lucide-react';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import { cn } from '../../lib/cn';

export interface CampusHeroSummaryItem {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
  variant?: 'default' | 'warning' | 'success';
}

interface CampusHeroProps {
  userName: string;
  roleLabel: string;
  subtitle?: string;
  departmentOrBranch?: string;
  idNumber?: string;
  summaryItems?: CampusHeroSummaryItem[];
}

export const CampusHero: React.FC<CampusHeroProps> = ({
  userName,
  roleLabel,
  subtitle,
  departmentOrBranch,
  idNumber,
  summaryItems = []
}) => {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="w-full space-y-4">
      {/* Visual Campus Hero Banner */}
      <div className="relative w-full rounded-2xl overflow-hidden border border-[#D7DEE8] bg-[#0B2545] shadow-sm group">
        {!imageError ? (
          <div className="relative w-full h-44 sm:h-52 md:h-60 overflow-hidden">
            <img
              src="/images/hiet_campus.jpg"
              alt="HIET Group of Institutions campus"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.01]"
              loading="eager"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B2545]/95 via-[#0B2545]/45 to-transparent pointer-events-none" />

            <div className="absolute top-3 left-3 sm:top-4 sm:left-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md text-[11px] font-semibold text-[#0f2942] border border-white/60 shadow-xs">
              <MapPin className="w-3 h-3 text-[#0f2942] shrink-0" />
              <span>Vidyanagar, Shahpur • Kangra (H.P.)</span>
            </div>

            <div className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-5 text-white">
              <div className="flex items-center gap-2 mb-1.5">
                <Badge className="bg-white/15 backdrop-blur-xs text-[10px] font-bold uppercase tracking-wider text-sky-200 border border-sky-400/30">
                  {roleLabel}
                </Badge>
                {departmentOrBranch && (
                  <span className="text-[11px] text-slate-200 font-medium truncate hidden xs:inline">
                    • {departmentOrBranch}
                  </span>
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight drop-shadow-xs">
                Welcome back, {userName}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200/95 font-medium mt-0.5 line-clamp-1 max-w-2xl drop-shadow-xs">
                {subtitle || 'Your campus, academics and college updates — all in one place.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-6 sm:p-8 bg-gradient-to-br from-[#0B2545] to-[#123D70] text-white">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
                <Building className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-sky-300">
                  HIET Group of Institutions
                </span>
                <div className="text-xs text-slate-200">
                  Vidyanagar, Shahpur, Kangra (H.P.)
                </div>
              </div>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-white mt-3">
              Welcome back, {userName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 mt-1">
              {subtitle || 'Your campus, academics and college updates — all in one place.'}
            </p>
          </div>
        )}
      </div>

      {/* Institutional ID & Status Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border-[#D7DEE8] text-xs">
        <div className="flex items-center gap-2 text-[#172B4D]">
          <ShieldCheck className="w-4 h-4 text-[#0f2942] shrink-0" />
          <span className="font-semibold">{roleLabel}:</span>
          <span className="font-bold text-[#0f2942]">{userName}</span>
          {idNumber && (
            <span className="text-[#64748B] font-mono text-[11px] ml-1">
              ({idNumber})
            </span>
          )}
        </div>
        <div className="text-[11px] text-[#64748B] font-medium">
          Himachal Institute of Engineering &amp; Technology
        </div>
      </Card>

      {/* Essential Summary Items */}
      {summaryItems.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {summaryItems.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Card
                key={idx}
                onClick={item.onClick}
                role={item.onClick ? 'button' : undefined}
                tabIndex={item.onClick ? 0 : undefined}
                onKeyDown={item.onClick ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    item.onClick?.();
                  }
                } : undefined}
                className={cn(
                  'p-3.5 text-left border-[#D7DEE8]',
                  item.onClick && 'cursor-pointer hover:border-[#0f2942]/60 hover:shadow-md hover:-translate-y-0.5'
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[11px] font-semibold text-[#64748B] truncate">
                    {item.label}
                  </span>
                  {Icon && (
                    <div
                      className={cn(
                        'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
                        item.variant === 'warning'
                          ? 'bg-rose-50 text-rose-600'
                          : item.variant === 'success'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-[#F3F5F8] text-[#0f2942]'
                      )}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
                <div
                  className={cn(
                    'font-display text-base sm:text-lg font-extrabold tracking-tight',
                    item.variant === 'warning'
                      ? 'text-rose-700'
                      : item.variant === 'success'
                      ? 'text-emerald-700'
                      : 'text-[#0f2942]'
                  )}
                >
                  {item.value}
                </div>
                {item.subtext && (
                  <div className="text-[10px] text-[#64748B] mt-0.5 truncate">
                    {item.subtext}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
