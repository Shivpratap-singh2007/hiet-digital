import React from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

export interface WizardStep {
  id: string;
  label: string;
  description?: string;
}

interface StepWizardProps {
  steps: readonly WizardStep[];
  currentStep: number;
  onStepChange: (nextStep: number) => void;
  canProceed?: boolean;
  onSubmit?: () => void;
  submitLabel?: string;
  hideDefaultSubmit?: boolean;
  children: React.ReactNode;
}

/** Breaks long forms into guided, bite-sized steps with visual progress. */
export const StepWizard: React.FC<StepWizardProps> = ({
  steps,
  currentStep,
  onStepChange,
  canProceed = true,
  onSubmit,
  submitLabel = 'Submit',
  hideDefaultSubmit = false,
  children,
}) => {
  const isFirst = currentStep <= 0;
  const isLast = currentStep >= steps.length - 1;
  const pct = Math.round(((currentStep + 1) / Math.max(1, steps.length)) * 100);

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-extrabold text-[#090D16]">
            Step {currentStep + 1} of {steps.length}: {steps[currentStep]?.label}
          </span>
          <span className="font-mono font-bold text-[#475569]">{pct}%</span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className="h-full w-full bg-[#0A192F] rounded-full origin-left transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${Math.max(0, Math.min(1, pct / 100))})` }}
          />
        </div>

        <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((step, idx) => {
            const done = idx < currentStep;
            const active = idx === currentStep;
            return (
              <button
                key={step.id}
                type="button"
                disabled={idx > currentStep && !canProceed}
                onClick={() => idx <= currentStep && onStepChange(idx)}
                className={cn(
                  'rounded-lg px-2 py-1.5 text-[10px] font-bold border flex items-center gap-1 justify-center transition-colors truncate',
                  active
                    ? 'bg-[#0A192F] text-white border-[#0A192F]'
                    : done
                    ? 'bg-emerald-50 text-[#059669] border-emerald-200 cursor-pointer'
                    : 'bg-[#F8FAFC] text-[#475569] border-[#E2E8F0]'
                )}
              >
                {done ? <Check className="w-3 h-3 shrink-0" /> : <span className="font-mono">{idx + 1}.</span>}
                <span className="truncate hidden sm:inline">{step.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-1">{children}</div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E2E8F0]">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isFirst}
          onClick={() => onStepChange(Math.max(0, currentStep - 1))}
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </Button>

        {isLast ? (
          hideDefaultSubmit ? (
            <span />
          ) : (
            <Button type="button" variant="dark" size="sm" disabled={!canProceed} onClick={onSubmit}>
              <Check className="w-3.5 h-3.5" /> {submitLabel}
            </Button>
          )
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={!canProceed}
            onClick={() => onStepChange(Math.min(steps.length - 1, currentStep + 1))}
          >
            Continue <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
};
