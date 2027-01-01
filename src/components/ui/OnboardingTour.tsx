import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Compass, X, ArrowRight, ArrowLeft, Check } from 'lucide-react';
import { ROLE_LABELS, type AppRole } from '@/config/constants';
import { Button, Badge } from '@/components/ui/Primitives';

interface TourStep {
  title: string;
  body: string;
  tip: string;
}

function getTourSteps(role: AppRole): TourStep[] {
  const roleLabel = ROLE_LABELS[role];
  return [
    {
      title: `Welcome to your ${roleLabel} deck`,
      body: 'Swipe up/down on mobile (or use ArrowUp/ArrowDown on desktop) to focus on one campus feature per screen.',
      tip: 'Each card fits cleanly without nested scroll conflicts.',
    },
    {
      title: 'Find anything instantly with Ctrl + K',
      body: 'Press Ctrl + K (or Cmd + K on Mac) from any screen to jump to modules, toggle dark mode, share a deep link, or manage devices.',
      tip: 'Type a few letters and press Enter.',
    },
    {
      title: 'Share exact screens via Deep Links',
      body: 'Click the Link icon in the top bar to copy a URL pointing straight to your current slide or module.',
      tip: 'Your colleague opens the exact same view.',
    },
    {
      title: 'Services, Drafts & Safety',
      body: 'Open Services on the bottom bar (or the left sidebar on desktop) for all campus modules. Long forms autosave drafts automatically, and SOS is always one tap away.',
      tip: 'Replay this tour anytime from the Help button or Ctrl + K.',
    },
  ];
}

interface OnboardingTourProps {
  role: AppRole;
  isOpen: boolean;
  onClose: () => void;
}

export function getOnboardingStorageKey(role: AppRole): string {
  return `hiet_onboarding_seen_v1_${role}`;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ role, isOpen, onClose }) => {
  const steps = getTourSteps(role);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (isOpen) setStepIdx(0);
  }, [isOpen, role]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        window.localStorage.setItem(getOnboardingStorageKey(role), '1');
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, role]);

  if (!isOpen || typeof document === 'undefined') return null;

  const current = steps[stepIdx];
  const isLast = stepIdx === steps.length - 1;
  const finish = () => {
    window.localStorage.setItem(getOnboardingStorageKey(role), '1');
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] bg-[#090D16]/65 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Campus Onboarding Tour"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden">
        <div className="bg-[#0A192F] text-white px-5 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="keep-light w-8 h-8 rounded-xl bg-white text-[#0A192F] flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-tight">Quick Guided Tour</p>
              <p className="font-mono text-[10px] text-slate-300">
                Step {stepIdx + 1} / {steps.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={finish}
            className="p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
            aria-label="Skip tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full w-full bg-[#0A192F] rounded-full origin-left transition-transform duration-200 ease-out"
              style={{ transform: `scaleX(${Math.max(0, Math.min(1, (stepIdx + 1) / steps.length))})` }}
            />
          </div>
          <h3 className="text-base font-extrabold text-[#090D16]">{current.title}</h3>
          <p className="text-xs text-[#475569] leading-relaxed">{current.body}</p>
          <Badge tone="neutral">{current.tip}</Badge>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={finish}
              className="text-[11px] font-bold text-[#475569] hover:text-[#090D16] cursor-pointer"
            >
              Skip tour
            </button>
            <div className="flex items-center gap-2">
              {stepIdx > 0 && (
                <Button type="button" size="sm" variant="outline" onClick={() => setStepIdx((i) => i - 1)}>
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => (isLast ? finish() : setStepIdx((i) => i + 1))}
              >
                {isLast ? (
                  <>
                    <Check className="w-3.5 h-3.5" /> Get Started
                  </>
                ) : (
                  <>
                    Next <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
