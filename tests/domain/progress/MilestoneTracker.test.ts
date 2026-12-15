import { MS_PER_MINUTE } from '@domain/core/units';
import { MilestoneTracker } from '@domain/progress/MilestoneTracker';
import { describe, expect, it } from 'vitest';
import { RecordingSink } from '../../support/testSimulation';

const T = 1_800_000_000_000;

describe('MilestoneTracker', () => {
  it('earns a stamp once, to the minute, and tells of it', () => {
    const tracker = new MilestoneTracker();
    const sink = new RecordingSink();
    expect(tracker.earn('firstEgg', T + 90_500, sink)).toBe(true);
    expect(tracker.earn('firstEgg', T + 200_000, sink)).toBe(false);
    expect(tracker.has('firstEgg')).toBe(true);
    expect(tracker.has('firstPupa')).toBe(false);
    expect(tracker.earned).toEqual([{ id: 'firstEgg', worldMs: T + MS_PER_MINUTE }]);
    expect(sink.events).toEqual([{ type: 'StampEarned', id: 'firstEgg' }]);
  });

  it('counts the stamps the player has not seen in the journal', () => {
    const tracker = new MilestoneTracker();
    const sink = new RecordingSink();
    expect(tracker.see()).toBe(false);
    tracker.earn('firstEgg', T, sink);
    tracker.earn('day', T, sink);
    expect(tracker.unseen).toBe(2);
    expect(tracker.see()).toBe(true);
    expect(tracker.unseen).toBe(0);
    tracker.earn('aphids', T, sink);
    expect(tracker.unseen).toBe(1);
  });

  it('begins the journal at its first step only', () => {
    const tracker = new MilestoneTracker();
    expect(tracker.sinceWorldMs).toBeNull();
    tracker.begin(T);
    tracker.begin(T + 5);
    expect(tracker.sinceWorldMs).toBe(T);
  });

  it('comes back from its data exactly, hash and all', () => {
    const tracker = new MilestoneTracker();
    const sink = new RecordingSink();
    tracker.begin(T);
    tracker.taste('apple');
    tracker.taste('honeydew');
    tracker.earn('apple', T + 60_000, sink);
    tracker.earn('honeydew', T + 120_000, sink);
    tracker.see();
    tracker.earn('rain', T + 180_000, sink);
    tracker.raining = true;
    const data = tracker.data();
    expect(data).toEqual({
      sinceWorldMs: T,
      earned: [
        { id: 'apple', worldMs: T + 60_000 },
        { id: 'honeydew', worldMs: T + 120_000 },
        { id: 'rain', worldMs: T + 180_000 },
      ],
      seen: 2,
      tasted: ['honeydew', 'apple'],
      raining: true,
    });
    const back = new MilestoneTracker(data);
    expect(back.data()).toEqual(data);
    expect(back.tasted('apple')).toBe(true);
    expect(back.tasted('seeds')).toBe(false);
    expect(back.unseen).toBe(1);
  });

  it('refuses a stamp earned twice or more seen than earned', () => {
    const base = { sinceWorldMs: T, seen: 0, tasted: [], raining: false };
    const twice = [
      { id: 'day', worldMs: T },
      { id: 'day', worldMs: T },
    ] as const;
    expect(() => new MilestoneTracker({ ...base, earned: twice })).toThrow(RangeError);
    expect(() => new MilestoneTracker({ ...base, earned: [], seen: 1 })).toThrow(RangeError);
  });
});
