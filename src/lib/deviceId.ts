const DEVICE_STORAGE_KEY = 'hiet_bound_device_id';

/**
 * Generates or retrieves a deterministic single-device identifier bound to this browser/phone.
 */
export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') {
    return 'server-device-id';
  }
  try {
    const existing = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    if (existing && existing.length >= 12) {
      return existing;
    }
    const entropy =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const platformHint = (navigator.platform || 'web').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
    const id = `DEV-${platformHint}-${entropy.slice(0, 12).toUpperCase()}`;
    window.localStorage.setItem(DEVICE_STORAGE_KEY, id);
    return id;
  } catch {
    return 'DEV-FALLBACK-001';
  }
}

export function clearLocalDeviceBinding(): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DEVICE_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  }
}
