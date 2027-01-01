import React from 'react';

export const CHUNK_RELOAD_KEY = 'hiet-chunk-reload';

export function isChunkLoadError(err: unknown): boolean {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : '';
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk \d+ failed|Unable to preload CSS/i.test(
    message
  );
}

/** Clears Cache Storage and unregisters stale service workers before reloading once. */
export async function clearCachesAndReload(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // Proceed to hard reload even if storage APIs are restricted
  }
  window.location.reload();
}

/**
 * Triggers at most one automatic reload per tab when a new deployment invalidates old hashed chunks.
 * Returns true if a reload was initiated.
 */
export function attemptOneTimeChunkReload(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.sessionStorage.getItem(CHUNK_RELOAD_KEY) === '1') {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, '1');
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

export function clearChunkReloadFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // Ignore restricted sessionStorage
  }
}

/**
 * Drop-in replacement for React.lazy that automatically reloads once if a deployment removed an old JS chunk.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      const mod = await importer();
      clearChunkReloadFlag();
      return mod;
    } catch (err) {
      if (isChunkLoadError(err) && attemptOneTimeChunkReload()) {
        // Hold promise briefly while the browser reloads fresh assets
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}
