import { TurnQueue } from '@view3d/assets/TurnQueue';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.useRealTimers());

describe('TurnQueue', () => {
  it('runs the work in order, with room for a frame between two', async () => {
    vi.useFakeTimers();
    const queue = new TurnQueue();
    const done: string[] = [];
    const [first, second] = ['a', 'b'].map((name) => queue.run(() => done.push(name)));
    await first;
    await Promise.resolve();
    expect(done).toEqual(['a']);
    await vi.advanceTimersByTimeAsync(50);
    await second;
    expect(done).toEqual(['a', 'b']);
  });

  it('tells a failure to who asked, and goes on', async () => {
    const queue = new TurnQueue();
    const failed = queue.run(() => {
      throw new Error('broken');
    });
    const next = queue.run(() => 7);
    await expect(failed).rejects.toThrow('broken');
    await expect(next).resolves.toBe(7);
  });
});
