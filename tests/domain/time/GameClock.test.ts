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
    expect(copy.state()).toEqual({
      tick: 1,
      simMs: 20,
      bioMs: 4_000,
      wallMs: 1_000,
      worldMs: 1_000,
    });
    expect(() => copy.advance(simMs(20), 1, epochMs(999))).toThrow(RangeError);
  });

  it('refuses a broken state', () => {
    const clock = new GameClock();
    const state = { tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: 0 };
    expect(() => clock.restore({ ...state, tick: -1 })).toThrow(RangeError);
    expect(() => clock.restore({ ...state, simMs: Number.NaN })).toThrow(RangeError);
    expect(() => clock.restore({ ...state, worldMs: Number.NaN })).toThrow(RangeError);
  });

  it('runs the world ahead of the wall by what a step adds, and holds it in a pause (MS-01)', () => {
    const clock = new GameClock();
    clock.hold(epochMs(5)); // nothing to hold before the first step
    clock.advance(simMs(20), 1, epochMs(50_000));
    clock.advance(simMs(20), 1, epochMs(50_001), 1, 19);
    expect([clock.wallMs, clock.worldMs]).toEqual([50_001, 50_020]);
    clock.hold(epochMs(60_000));
    expect([clock.tick, clock.wallMs, clock.worldMs]).toEqual([2, 60_000, 50_020]);
    clock.advance(simMs(20), 1, epochMs(60_020));
    expect(clock.worldMs).toBe(50_040);
    // A world behind the wall is a sound save.
    const back = new GameClock();
    back.restore(clock.state());
    expect(back.state()).toEqual(clock.state());
    expect(() => clock.hold(epochMs(1))).toThrow(RangeError);
    expect(() => clock.advance(simMs(20), 1, epochMs(60_040), 1, -1)).toThrow(RangeError);
  });

  it('runs the garden’s time with the wall time, faster when the world is accelerated', () => {
    const clock = new GameClock();
    expect(clock.worldMs).toBe(0);
    clock.advance(simMs(100), 1, epochMs(50_000));
    expect(clock.worldMs).toBe(50_000); // it starts at the first wall time
    clock.advance(simMs(100), 1, epochMs(50_100));
    expect(clock.worldMs).toBe(50_100);
    clock.advance(simMs(100), 1, epochMs(50_200), 600);
    expect(clock.worldMs).toBe(50_100 + 100 * 600);
    // A gap in the wall time is a gap in the garden's time too.
    clock.advance(simMs(100), 1, epochMs(60_200));
    expect(clock.worldMs).toBe(50_100 + 100 * 600 + 10_000);
    expect(() => clock.advance(simMs(100), 1, epochMs(60_300), 0.5)).toThrow(RangeError);
  });

  it('lets the wall and the garden’s time go on while the colony rests (M2-05)', () => {
    const clock = new GameClock();
    clock.advance(simMs(20), 20, epochMs(60_000), 2);
    const before = clock.state();
    clock.rest(epochMs(3_660_000), 2);
    expect([clock.tick, clock.simMs, clock.bioMs]).toEqual([
      before.tick,
      before.simMs,
      before.bioMs,
    ]);
    expect(clock.wallMs).toBe(3_660_000);
    expect(clock.worldMs).toBe(before.worldMs + 3_600_000 * 2);
    expect(() => clock.rest(epochMs(1_000))).toThrow(RangeError);
    expect(() => clock.rest(epochMs(3_700_000), 0)).toThrow(RangeError);
  });
});
