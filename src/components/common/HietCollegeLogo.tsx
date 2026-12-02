import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { cn } from '../../lib/cn';

interface Props {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'icon-only' | 'badge' | 'full';
  className?: string;
  glow?: boolean;
}

export const HietCollegeLogo: React.FC<Props> = ({
  size = 'md',
  variant = 'full',
  className = '',
  glow = true
}) => {
  const [imageError, setImageError] = useState(false);

  const iconSizes = {
    sm: 'w-7 h-7 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-xl'
  };

  const renderEmblem = () => (
    <div
      className={cn(
        'relative group/emblem rounded-2xl bg-white flex items-center justify-center p-1 shrink-0 border border-slate-200/90 transition-all duration-300 hover:scale-105',
        iconSizes[size],
        glow ? 'shadow-md shadow-[#0f2942]/10 ring-2 ring-[#0f2942]/10' : 'shadow-xs'
      )}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent rounded-2xl pointer-events-none" />

      {!imageError ? (
        <img
          src="/images/hiet_crest.png"
          alt="HIET College Official Logo"
          onError={() => setImageError(true)}
          className="w-full h-full object-contain drop-shadow-xs group-hover/emblem:scale-105 transition-transform duration-300"
        />
      ) : (
        <GraduationCap className="w-4/5 h-4/5 text-[#0f2942]" />
      )}

      <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500 border-2 border-white" />
      </span>
    </div>
  );

  if (variant === 'icon-only') {
    return <div className={cn('inline-flex', className)}>{renderEmblem()}</div>;
  }

  if (variant === 'badge') {
    return (
      <div className={cn('inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-2xs max-w-full', className)}>
        {renderEmblem()}
        <div className="text-left min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-display font-extrabold text-xs sm:text-sm text-[#0f2942] tracking-tight">
              HIET GROUP OF INSTITUTIONS
            </span>
          </div>
          <p className="text-[10px] text-slate-500 font-medium truncate">Vidyanagar, Shahpur (H.P.)</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2 sm:gap-3 select-none min-w-0', className)}>
      {renderEmblem()}
      <div className="text-left min-w-0">
        <div className="flex items-center gap-1 sm:gap-2">
          <span className="font-display font-extrabold text-sm sm:text-base tracking-tight text-[#0f2942] shrink-0">
            HIET GROUP OF INSTITUTIONS
          </span>
        </div>
        <p className="hidden md:block text-[11px] text-slate-500 font-medium tracking-tight truncate max-w-xs lg:max-w-md">
          Vidyanagar, Shahpur, Distt. Kangra (H.P.)
        </p>
      </div>
    </div>
  );
};
