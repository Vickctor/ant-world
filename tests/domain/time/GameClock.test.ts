import { epochMs, simMs } from '@domain/core/units';
import { GameClock } from '@domain/time/GameClock';
import { describe, expect, it } from 'vitest';

describe('GameClock', () => {
  it('starts at zero', () => {
    const clock = new GameClock();
    expect([clock.tick, clock.simMs, clock.bioMs, clock.wallMs]).toEqual([0, 0, 0, 0]);
  });

  it('advances motion time 1:1 and biological time by bioScale', () => {
    const clock = new GameClock();
    clock.advance(simMs(20), 200, epochMs(1_000));
    clock.advance(simMs(20), 200, epochMs(1_020));
    expect(clock.tick).toBe(2);
    expect(clock.simMs).toBe(40);
    expect(clock.bioMs).toBe(8_000);
    expect(clock.wallMs).toBe(1_020);
  });

  it('lets biology stand still at bioScale 0', () => {
    const clock = new GameClock();
    clock.advance(simMs(20), 0, epochMs(0));
    expect(clock.simMs).toBe(20);
    expect(clock.bioMs).toBe(0);
  });

  it('rejects invalid steps', () => {
    const clock = new GameClock();
    expect(() => clock.advance(simMs(0), 1, epochMs(0))).toThrow(RangeError);
    expect(() => clock.advance(simMs(Number.NaN), 1, epochMs(0))).toThrow(RangeError);
    expect(() => clock.advance(simMs(20), -1, epochMs(0))).toThrow(RangeError);
    expect(() => clock.advance(simMs(20), Number.POSITIVE_INFINITY, epochMs(0))).toThrow(
      RangeError,
    );
    expect(() => clock.advance(simMs(20), 1, epochMs(Number.NaN))).toThrow(RangeError);
    expect(clock.tick).toBe(0);
  });

  it('refuses wall time that runs backwards, but allows steps at the same time', () => {
    const clock = new GameClock();
    clock.advance(simMs(20), 1, epochMs(5_000));
    clock.advance(simMs(20), 1, epochMs(5_000));
    expect(() => clock.advance(simMs(20), 1, epochMs(4_999))).toThrow(RangeError);
    expect(clock.tick).toBe(2);
  });

  it('gives its state as data and takes it back', () => {
    const clock = new GameClock();
    clock.advance(simMs(20), 200, epochMs(1_000));
    const copy = new GameClock();
    copy.restore(clock.state());
    expect(copy.state()).toEqual({ tick: 1, simMs: 20, bioMs: 4_000, wallMs: 1_000 });
    expect(() => copy.advance(simMs(20), 1, epochMs(999))).toThrow(RangeError);
  });

  it('refuses a broken state', () => {
    const clock = new GameClock();
    expect(() => clock.restore({ tick: -1, simMs: 0, bioMs: 0, wallMs: 0 })).toThrow(RangeError);
    expect(() => clock.restore({ tick: 1, simMs: Number.NaN, bioMs: 0, wallMs: 0 })).toThrow(
      RangeError,
    );
  });
});
