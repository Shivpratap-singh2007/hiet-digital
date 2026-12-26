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
 * Full-viewport 100dvh locked snap slide with uniform canvas (#F8FAFC light / #090B10 dark).
 * Uses balanced top-to-bottom spacing instead of floating a small card in dead vertical space.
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
      <div
        className={cn(
          'relative z-10 flex-1 min-h-0 w-full mx-auto flex flex-col justify-between overflow-hidden',
          'px-4 sm:px-5 lg:px-10',
          wide ? 'max-w-5xl' : 'max-w-xl'
        )}
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 72px)',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 84px)',
        }}
      >
        <div className="flex-1 min-h-0 flex flex-col justify-start lg:justify-center">
          {children}
        </div>
      </div>
    </section>
  );
};
