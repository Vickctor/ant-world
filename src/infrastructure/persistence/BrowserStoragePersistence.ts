import type { StoragePersistence } from '@application/ports/StoragePersistence';

/**
 * `navigator.storage` (M2-04, ADR-0036). Where the browser has none (old Safari, some
 * embedded views), the storage counts as not persistent and asking does nothing.
 */
export class BrowserStoragePersistence implements StoragePersistence {
  async persisted(): Promise<boolean> {
    try {
      return (await navigator.storage?.persisted?.()) ?? false;
    } catch {
      return false;
    }
  }

  async persist(): Promise<boolean> {
    try {
      return (await navigator.storage?.persist?.()) ?? false;
    } catch {
      return false;
    }
  }
}
