import React from 'react';
import { cn } from '@/lib/cn';
import type { ReelTone } from '@/components/reels/types';

interface ReelSlideProps {
  id: string;
  index: number;
  tone?: ReelTone;
  wide?: boolean;
  children: React.ReactNode;
}

/**
 * Full-viewport 100dvh locked snap slide with a 100% UNIFORM crisp Off-White
 * (#F8FAFC) canvas so scrolling never flashes between dark and light screens.
 */
export const ReelSlide: React.FC<ReelSlideProps> = ({
  id,
  index,
  wide = false,
  children,
}) => {
  return (
    <section
      id={id}
      data-slide-index={index}
      className="h-[100dvh] w-full shrink-0 snap-start snap-always flex flex-col relative overflow-hidden bg-[#F8FAFC] text-[#090D16] border-b border-[#E2E8F0]"
    >
      {/* Balanced full-width safe viewport clearing fixed top header (56px) and bottom nav bar (64px) */}
      <div
        className={cn(
          'relative z-10 flex-1 min-h-0 w-full mx-auto flex flex-col justify-center overflow-hidden',
          'px-4 sm:px-5 lg:px-10',
          wide ? 'max-w-5xl' : 'max-w-xl'
        )}
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 64px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 74px)',
        }}
      >
        {children}
      </div>
    </section>
  );
};
