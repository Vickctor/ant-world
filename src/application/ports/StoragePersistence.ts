/**
 * Whether the browser may clear the saves by itself when it runs short of space (M2-04,
 * ADR-0036): `navigator.storage` in the browser.
 */
export interface StoragePersistence {
  /** True when the browser keeps the storage until the player clears it. */
  persisted(): Promise<boolean>;
  /** Asks for it; the browser decides (Chrome by use, Firefox by asking once). */
  persist(): Promise<boolean>;
}
