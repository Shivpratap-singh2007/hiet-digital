import { useCallback, useEffect, useRef, useState } from 'react';

interface DraftEnvelope<T> {
  value: T;
  savedAt: string;
}

/**
 * Debounced localStorage draft autosave & restore hook so users never lose long writing.
 */
export function useDraftAutosave<T>(storageKey: string, initialValue: T, debounceMs: number = 500) {
  const fullKey = `hiet_draft_v1_${storageKey}`;
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const raw = window.localStorage.getItem(fullKey);
      if (!raw) return initialValue;
      const parsed = JSON.parse(raw) as DraftEnvelope<T>;
      if (parsed && typeof parsed === 'object' && 'value' in parsed) {
        return parsed.value;
      }
    } catch {
      // Ignore corrupt draft payloads
    }
    return initialValue;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(fullKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DraftEnvelope<T>;
        if (parsed?.savedAt) setRestoredAt(parsed.savedAt);
      }
    } catch {
      // ignore
    }
  }, [fullKey]);

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        const nowIso = new Date().toISOString();
        const env: DraftEnvelope<T> = { value, savedAt: nowIso };
        window.localStorage.setItem(fullKey, JSON.stringify(env));
        setLastSavedAt(nowIso);
      } catch {
        // Ignore storage quota errors
      }
    }, debounceMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [value, fullKey, debounceMs]);

  const clearDraft = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    try {
      window.localStorage.removeItem(fullKey);
    } catch {
      // ignore
    }
    setRestoredAt(null);
    setLastSavedAt(null);
    setValue(initialValue);
  }, [fullKey, initialValue]);

  return {
    value,
    setValue,
    restoredAt,
    lastSavedAt,
    clearDraft,
    dismissRestoreBanner: () => setRestoredAt(null),
  };
}
