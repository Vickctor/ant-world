import { ObservationLog } from '@domain/progress/ObservationLog';
import { describe, expect, it } from 'vitest';
import { RecordingSink } from '../../support/testSimulation';

describe('ObservationLog', () => {
  it('starts with empty places to deal, none made', () => {
    const log = new ObservationLog(null, 3);
    expect(log.slots).toEqual([
      { id: null, fromDay: 0 },
      { id: null, fromDay: 0 },
      { id: null, fromDay: 0 },
    ]);
    expect(log.made).toEqual([]);
    expect(log.unseen).toBe(0);
  });

  it('makes an open observation once: kept to the minute, the place waits for tomorrow', () => {
    const log = new ObservationLog(null, 3);
    const sink = new RecordingSink();
    log.open(1, 'scout');
    expect(log.isOpen('scout')).toBe(true);
    log.make(1, 125_000, 40, sink, 7);
    expect(log.slots[1]).toEqual({ id: null, fromDay: 41 });
    expect(log.made).toEqual([{ id: 'scout', worldMs: 120_000 }]);
    expect(log.has('scout')).toBe(true);
    expect(log.isOpen('scout')).toBe(false);
    expect(sink.events).toEqual([{ type: 'ObservationMade', id: 'scout', antId: 7 }]);
    expect(log.unseen).toBe(1);
    expect(log.see()).toBe(true);
    expect(log.see()).toBe(false);
    expect(log.unseen).toBe(0);
  });

  it('swaps a place and remembers the day; refuses to open over an open one', () => {
    const log = new ObservationLog(null, 3);
    log.open(0, 'rest');
    log.swap(0, 'doze', 12);
    expect(log.slots[0]?.id).toBe('doze');
    expect(log.swapDay).toBe(12);
    expect(() => log.open(0, 'scout')).toThrow(RangeError);
    expect(() => log.make(2, 0, 0, new RecordingSink(), 1)).toThrow(RangeError);
  });

  it('round-trips its data, and refuses an observation made twice', () => {
    const log = new ObservationLog(null, 3);
    log.open(0, 'rest');
    log.make(0, 60_000, 3, new RecordingSink(), 2);
    log.open(1, 'doze');
    const again = new ObservationLog(log.data(), 3);
    expect(again.data()).toEqual(log.data());
    const made = [
      { id: 'rest', worldMs: 0 },
      { id: 'rest', worldMs: 1 },
    ] as const;
    expect(() => new ObservationLog({ slots: [], made, seen: 0, swapDay: null }, 3)).toThrow(
      RangeError,
    );
  });
});
