import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

interface UnsavedChangesContextValue {
  hasUnsaved: boolean;
  setDirtyKey: (key: string, dirty: boolean) => void;
  clearAllDirty: () => void;
  confirmDiscardIfDirty: () => boolean;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue>({
  hasUnsaved: false,
  setDirtyKey: () => undefined,
  clearAllDirty: () => undefined,
  confirmDiscardIfDirty: () => true,
});

export const UnsavedChangesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dirtyRef = useRef<Set<string>>(new Set());
  const [count, setCount] = useState(0);

  const setDirtyKey = useCallback((key: string, dirty: boolean) => {
    const set = dirtyRef.current;
    const prevSize = set.size;
    if (dirty) set.add(key);
    else set.delete(key);
    if (set.size !== prevSize) setCount(set.size);
  }, []);

  const clearAllDirty = useCallback(() => {
    if (dirtyRef.current.size === 0) return;
    dirtyRef.current.clear();
    setCount(0);
  }, []);

  const confirmDiscardIfDirty = useCallback(() => {
    if (dirtyRef.current.size === 0) return true;
    if (typeof window === 'undefined') return true;
    const ok = window.confirm('You have unsaved changes. Close without saving?');
    if (ok) {
      dirtyRef.current.clear();
      setCount(0);
    }
    return ok;
  }, []);

  return (
    <UnsavedChangesContext.Provider
      value={{ hasUnsaved: count > 0, setDirtyKey, clearAllDirty, confirmDiscardIfDirty }}
    >
      {children}
    </UnsavedChangesContext.Provider>
  );
};

export function useUnsavedChanges(): UnsavedChangesContextValue {
  return useContext(UnsavedChangesContext);
}
