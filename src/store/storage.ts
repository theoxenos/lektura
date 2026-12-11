type StorageGetter = () => Pick<Storage, 'getItem' | 'setItem'>;

export function readStoredValue<T>(getStorage: StorageGetter, key: string, fallback: T): T {
  try {
    const raw = getStorage().getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeStoredValue<T>(getStorage: StorageGetter, key: string, value: T, isReady: boolean): void {
  if (!isReady) return;

  try {
    getStorage().setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}