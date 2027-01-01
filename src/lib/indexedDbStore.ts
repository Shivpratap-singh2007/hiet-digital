const DB_NAME = 'hiet_digital_campus_cache';
const STORE_NAME = 'kv';
const DB_VERSION = 1;

const memoryFallback = new Map<string, unknown>();

let dbPromise: Promise<IDBDatabase | null> | null = null;

function hasIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

/**
 * Lightweight async IndexedDB key-value store for large campus datasets so the main thread never freezes.
 * Falls back transparently to memory when IndexedDB is unavailable (e.g. restricted browsing or tests).
 */
export const indexedDbStore = {
  isSupported(): boolean {
    return hasIndexedDb();
  },

  async get<T>(key: string): Promise<T | null> {
    const db = await openDb();
    if (!db) {
      return (memoryFallback.get(key) as T | undefined) ?? null;
    }

    return new Promise<T | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
        req.onerror = () => resolve((memoryFallback.get(key) as T | undefined) ?? null);
      } catch {
        resolve((memoryFallback.get(key) as T | undefined) ?? null);
      }
    });
  },

  async set<T>(key: string, value: T): Promise<void> {
    memoryFallback.set(key, value);
    const db = await openDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  },

  async remove(key: string): Promise<void> {
    memoryFallback.delete(key);
    const db = await openDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  },
};
