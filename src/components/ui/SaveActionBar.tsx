import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, Save } from 'lucide-react';
import { useUnsavedChanges } from '@/context/UnsavedChangesContext';
import { useToast } from '@/components/ui/ToastProvider';
import { Badge, Button } from '@/components/ui/Primitives';
import { cn } from '@/lib/cn';

export interface SaveResult {
  ok: boolean;
  error?: string;
  message?: string;
}

export function formatIstSavedTime(date: Date = new Date()): string {
  try {
    return `${date.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).toUpperCase()} IST`;
  } catch {
    return 'IST';
  }
}

interface SaveActionBarProps {
  label: string;
  isDirty?: boolean;
  disabled?: boolean;
  summary?: string;
  stepText?: string | null;
  sticky?: boolean;
  savedLabel?: string;
  externalSavedAt?: string | null;
  isPreviewMode?: boolean;
  toastTitle?: string;
  guardKey?: string;
  className?: string;
  /** Runs BEFORE entering Saving... / timeout (ideal for interactive re-auth prompts). */
  onBeforeSave?: () => Promise<boolean> | boolean;
  onSave: () => Promise<SaveResult | void> | SaveResult | void;
}

/**
 * Standardized explicit Save control with 4 states:
 *   1. Unsaved / Dirty (amber pill + enabled primary CTA)
 *   2. Saving (spinner + disabled to block double submits)
 *   3. Confirmed Saved (emerald Saved ✓ + exact IST timestamp)
 *   4. Failed (inline red error + Retry Save — never fakes success)
 */
export const SaveActionBar: React.FC<SaveActionBarProps> = ({
  label,
  isDirty = false,
  disabled = false,
  summary,
  stepText = null,
  sticky = false,
  savedLabel,
  externalSavedAt = null,
  isPreviewMode = false,
  toastTitle,
  guardKey,
  className,
  onBeforeSave,
  onSave,
}) => {
  const { setDirtyKey } = useUnsavedChanges();
  const { pushToast } = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(externalSavedAt);
  const [savedMsg, setSavedMsg] = useState<string | null>(savedLabel ?? null);

  useEffect(() => {
    if (externalSavedAt) setSavedAt(externalSavedAt);
  }, [externalSavedAt]);

  useEffect(() => {
    if (!guardKey) return;
    setDirtyKey(guardKey, isDirty && !saving);
    return () => setDirtyKey(guardKey, false);
  }, [guardKey, isDirty, saving, setDirtyKey]);

  const runSave = async () => {
    if (saving || disabled) return;
    setError(null);

    if (onBeforeSave) {
      let authorized = false;
      try {
        authorized = await onBeforeSave();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Verification failed. Please retry.');
        return;
      }
      if (!authorized) {
        setError('Identity verification cancelled. No changes were saved.');
        return;
      }
    }

    setSaving(true);
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      const savePromise = Promise.resolve(onSave());
      const timeoutPromise = new Promise<SaveResult>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error('Request timed out — server did not respond. Please retry.'));
        }, 20_000);
      });
      const res = await Promise.race([savePromise, timeoutPromise]);
      if (timeoutId) clearTimeout(timeoutId);
      if (res && res.ok === false) {
        setError(res.error ?? 'Save failed. Please verify permissions or connection and retry.');
        return;
      }
      const ts = formatIstSavedTime();
      const confirmedText = (res && res.message) || savedLabel || 'Saved';
      setSavedAt(ts);
      setSavedMsg(confirmedText);
      if (guardKey) setDirtyKey(guardKey, false);
      pushToast(
        toastTitle ?? `${confirmedText} ✓`,
        isPreviewMode ? `Saved locally at ${ts} (Preview)` : `Confirmed at ${ts}`,
        'success'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save right now. Please try again.');
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      setSaving(false);
    }
  };

  const showSaved = Boolean(savedAt) && !isDirty && !error && !saving;

  return (
    <div
      className={cn(
        'rounded-2xl border p-3.5 transition-colors space-y-2.5',
        error
          ? 'border-red-200 bg-red-50/60 dark:border-red-500/40 dark:bg-red-500/10'
          : isDirty
          ? 'border-amber-200 bg-amber-50/60 dark:border-amber-500/35 dark:bg-amber-500/10'
          : 'border-[#E2E8F0] bg-[#F8FAFC] dark:border-[#2A3347] dark:bg-[#1A202E]',
        sticky && 'sticky bottom-2 z-20 shadow-lg backdrop-blur-sm',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {saving ? (
            <Badge tone="navy">
              <Loader2 className="w-3 h-3 animate-spin" /> Saving...
            </Badge>
          ) : error ? (
            <Badge tone="critical">
              <AlertTriangle className="w-3 h-3" /> Save Failed
            </Badge>
          ) : isDirty ? (
            <Badge tone="pending">Unsaved changes</Badge>
          ) : showSaved ? (
            <Badge tone="safe">
              <CheckCircle2 className="w-3 h-3" /> {savedMsg ?? 'Saved'} ✓
            </Badge>
          ) : null}

          {showSaved && savedAt && (
            <span className="font-mono text-[10px] font-semibold text-[#475569] dark:text-[#A1AEBF]">
              Saved at {savedAt}
              {isPreviewMode ? ' (Preview)' : ''}
            </span>
          )}

          {summary && (
            <span className="text-[11px] font-bold text-[#090D16] dark:text-slate-100">
              {summary}
            </span>
          )}
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={saving || disabled}
          onClick={() => void runSave()}
          className="shrink-0"
        >
          {saving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Saving...</span>
            </>
          ) : error ? (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Save</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>{label}</span>
            </>
          )}
        </Button>
      </div>

      {saving && stepText && (
        <p role="status" className="font-mono text-[11px] font-semibold text-[#172A46] dark:text-slate-200">
          {stepText}
        </p>
      )}

      {error && (
        <p role="alert" className="text-[11px] font-semibold text-[#DC2626] dark:text-red-300 leading-relaxed">
          {error}
        </p>
      )}
    </div>
  );
};
