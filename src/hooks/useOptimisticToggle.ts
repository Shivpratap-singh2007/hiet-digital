import { useCallback, useState } from 'react';

interface OptimisticToggleState {
  /** Tracks immediate optimistic overrides keyed by item ID while async action settles. */
  overrides: Record<string, boolean>;
  getValue: (id: string, serverValue: boolean) => boolean;
  toggle: (
    id: string,
    nextValue: boolean,
    commit: () => void | Promise<void>,
    onError?: (err: unknown) => void
  ) => Promise<void>;
}

export function useOptimisticToggle(): OptimisticToggleState {
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const getValue = useCallback(
    (id: string, serverValue: boolean): boolean =>
      Object.prototype.hasOwnProperty.call(overrides, id) ? overrides[id] : serverValue,
    [overrides]
  );

  const toggle = useCallback(
    async (
      id: string,
      nextValue: boolean,
      commit: () => void | Promise<void>,
      onError?: (err: unknown) => void
    ) => {
      // Apply instant optimistic UI flip before awaiting storage/network
      setOverrides((prev) => ({ ...prev, [id]: nextValue }));
      try {
        await commit();
        setOverrides((prev) => {
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
      } catch (err) {
        // Roll back immediately on failure
        setOverrides((prev) => {
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
        onError?.(err);
      }
    },
    []
  );

  return { overrides, getValue, toggle };
}
