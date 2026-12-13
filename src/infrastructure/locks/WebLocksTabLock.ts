import type { TabLease, TabLock } from '@application/ports/TabLock';

/**
 * The tab lock on the Web Locks API (ADR-0018). The browser releases the lock when the tab
 * closes or crashes, so a waiting tab always gets its turn. Without the API (an old browser)
 * every tab simulates, as before.
 */
export class WebLocksTabLock implements TabLock {
  readonly #name: string;
  readonly #locks: LockManager | null;

  constructor(name: string, locks: LockManager | null = globalThis.navigator?.locks ?? null) {
    this.#name = name;
    this.#locks = locks;
  }

  acquire(onWaiting: () => void): Promise<TabLease> {
    const locks = this.#locks;
    if (locks === null) {
      return Promise.resolve({ release: () => {} });
    }
    return new Promise<TabLease>((resolve, reject) => {
      // Holds the lock until the lease is released: the request lasts as long as this promise.
      const hold = (lock: Lock | null): Promise<void> | null => {
        if (lock === null) {
          return null;
        }
        return new Promise<void>((release) => resolve({ release: () => release() }));
      };
      locks
        .request(this.#name, { ifAvailable: true }, hold)
        .then((result) => {
          if (result === null) {
            onWaiting();
            return locks.request(this.#name, hold);
          }
          return undefined;
        })
        .catch(reject);
    });
  }
}
