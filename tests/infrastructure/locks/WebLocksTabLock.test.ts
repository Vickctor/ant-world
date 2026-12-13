import { WebLocksTabLock } from '@infrastructure/locks/WebLocksTabLock';
import { describe, expect, it, vi } from 'vitest';

type Callback = (lock: Lock | null) => unknown;

/** Exclusive locks as the Web Locks API grants them: in request order, `ifAvailable` or queued. */
class FakeLocks {
  readonly #held = new Set<string>();
  readonly #queues = new Map<string, (() => void)[]>();

  request(name: string, second: LockOptions | Callback, third?: Callback): Promise<unknown> {
    const options = typeof second === 'function' ? {} : second;
    const callback = typeof second === 'function' ? second : third;
    if (!callback) throw new Error('callback expected');
    if (!this.#held.has(name)) {
      return this.#grant(name, callback);
    }
    if (options.ifAvailable) {
      return Promise.resolve(callback(null));
    }
    return new Promise((resolve, reject) => {
      const queue = this.#queues.get(name) ?? [];
      queue.push(() => this.#grant(name, callback).then(resolve, reject));
      this.#queues.set(name, queue);
    });
  }

  #grant(name: string, callback: Callback): Promise<unknown> {
    this.#held.add(name);
    return Promise.resolve(callback({ name, mode: 'exclusive' } as Lock)).finally(() => {
      this.#held.delete(name);
      this.#queues.get(name)?.shift()?.();
    });
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('WebLocksTabLock', () => {
  it('lets one tab simulate, and the next one when the first goes away', async () => {
    const locks = new FakeLocks() as unknown as LockManager;
    const firstWaiting = vi.fn();
    const first = await new WebLocksTabLock('colony', locks).acquire(firstWaiting);
    expect(firstWaiting).not.toHaveBeenCalled();

    const secondWaiting = vi.fn();
    let secondLease: { release(): void } | null = null;
    void new WebLocksTabLock('colony', locks).acquire(secondWaiting).then((lease) => {
      secondLease = lease;
    });
    await settle();
    expect(secondWaiting).toHaveBeenCalledTimes(1);
    expect(secondLease).toBeNull();

    first.release();
    await settle();
    expect(secondLease).not.toBeNull();
  });

  it('keeps different names apart', async () => {
    const locks = new FakeLocks() as unknown as LockManager;
    await new WebLocksTabLock('a', locks).acquire(() => {});
    const waiting = vi.fn();
    await new WebLocksTabLock('b', locks).acquire(waiting);
    expect(waiting).not.toHaveBeenCalled();
  });

  it('lets every tab run where the browser has no lock API', async () => {
    const waiting = vi.fn();
    await new WebLocksTabLock('colony', null).acquire(waiting);
    await new WebLocksTabLock('colony', null).acquire(waiting);
    expect(waiting).not.toHaveBeenCalled();
  });
});
