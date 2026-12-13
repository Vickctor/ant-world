/** Held while this tab simulates the colony; released when the tab goes away. */
export interface TabLease {
  release(): void;
}

/**
 * Makes sure only one browser tab simulates (and saves) the colony at a time (ADR-0018).
 * A second tab waits until the first one is closed, then takes over from its last save.
 */
export interface TabLock {
  /**
   * Resolves once this tab holds the lock. If another tab holds it, `onWaiting` is called
   * first, and the promise resolves only when that tab lets go.
   */
  acquire(onWaiting: () => void): Promise<TabLease>;
}
