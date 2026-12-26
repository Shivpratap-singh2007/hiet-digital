import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { ModuleErrorBoundary } from '@/components/ui/ModuleErrorBoundary';
import { useUnsavedChanges } from '@/context/UnsavedChangesContext';
import { cn } from '@/lib/cn';

interface BottomSheetDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  tall?: boolean;
}

/**
 * Isolated slide-up bottom sheet drawer with touch swipe-to-close.
 * Prevents inner scrolling from fighting the parent Reels vertical snap feed.
 */
export const BottomSheetDrawer: React.FC<BottomSheetDrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-3xl',
  tall = true,
}) => {
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const startYRef = useRef<number | null>(null);
  const { confirmDiscardIfDirty } = useUnsavedChanges();

  const requestClose = () => {
    if (confirmDiscardIfDirty()) onClose();
  };

  useEffect(() => {
    if (!isOpen) {
      setDragOffsetY(0);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose, confirmDiscardIfDirty]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleTouchStart = (e: React.TouchEvent) => {
    startYRef.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0) setDragOffsetY(Math.min(delta, 280));
  };

  const handleTouchEnd = () => {
    if (dragOffsetY > 90) {
      requestClose();
    }
    setDragOffsetY(0);
    startYRef.current = null;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] bg-[#090D16]/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in no-print"
      onClick={requestClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'w-full bg-white text-[#090D16] dark:bg-[#121620] dark:text-slate-100 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E2E8F0] dark:border-[#232A3B] flex flex-col overflow-hidden animate-sheet-up',
          tall ? 'max-h-[90dvh] h-[86dvh] sm:h-auto sm:max-h-[88dvh]' : 'max-h-[85dvh]',
          maxWidthClass
        )}
        style={{
          transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
          transition: dragOffsetY === 0 ? 'transform 180ms ease-out' : 'none',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle & Navy Header (swipe down here to dismiss) */}
        <div
          className="bg-[#0A192F] dark:bg-[#0C0F16] dark:border-b dark:border-[#232A3B] text-white shrink-0 select-none touch-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
            <span className="w-11 h-1 rounded-full bg-white/30" />
          </div>
          <div className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">{title}</h2>
              {subtitle && (
                <p className="text-[11px] text-slate-300 truncate mt-0.5">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={requestClose}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 active:scale-90 transition-all"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Isolated scrollable body with module-level Error Boundary */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 min-h-0 bg-[#F8FAFC] dark:bg-[#090B10]">
          <ModuleErrorBoundary moduleName={title}>{children}</ModuleErrorBoundary>
        </div>
      </div>
    </div>,
    document.body
  );
};
