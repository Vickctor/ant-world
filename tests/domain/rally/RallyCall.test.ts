import { StateHasher } from '@domain/core/StateHasher';
import { parseRally } from '@domain/rally/parseSavedRally';
import { RallyCall, type RallyData } from '@domain/rally/RallyCall';
import { SaveFormatError } from '@domain/sim/saveFields';
import { describe, expect, it } from 'vitest';

const CALL: RallyData = {
  x: 40,
  z: -20,
  radiusMm: 25,
  item: null,
  untilMs: 3_600_000,
  ants: [4, 9, 7],
  loads: 0,
};

const hash = (rally: RallyCall) => {
  const hasher = new StateHasher();
  rally.hashInto(hasher);
  return hasher.digest();
};

describe('RallyCall', () => {
  it('names its ants, counts their loads, and forgets all when it ends', () => {
    const rally = new RallyCall(null);
    rally.took();
    expect([rally.active, rally.size, rally.loads]).toEqual([false, 0, 0]);
    rally.start(CALL);
    rally.took();
    expect([rally.active, rally.size, rally.loads, rally.has(9), rally.has(1)]).toEqual([
      true,
      3,
      1,
      true,
      false,
    ]);
    rally.end();
    expect([rally.active, rally.size, rally.has(9), rally.data()]).toEqual([false, 0, false, null]);
  });

  it('wants the food it was called to, or any in its circle', () => {
    const rally = new RallyCall(CALL);
    expect(rally.wants({ id: 1, x: 50, z: -10 })).toBe(true);
    expect(rally.wants({ id: 1, x: 70, z: -20 })).toBe(false);
    rally.start({ ...CALL, item: 5 });
    expect(rally.wants({ id: 1, x: 40, z: -20 })).toBe(false);
    expect(rally.wants({ id: 5, x: 40, z: -20 })).toBe(true);
  });

  it('loses the ants that are gone', () => {
    const rally = new RallyCall(CALL);
    rally.keep((id) => id !== 9);
    rally.drop(4);
    expect(rally.data()?.ants).toEqual([7]);
  });

  it('goes through a save, and a changed save is another state', () => {
    const rally = new RallyCall(CALL);
    rally.took();
    const saved = parseRally(JSON.parse(JSON.stringify(rally.data())));
    expect(saved).toEqual({ ...CALL, loads: 1 });
    expect(hash(new RallyCall(saved))).toBe(hash(rally));
    expect(hash(new RallyCall(CALL))).not.toBe(hash(rally));
    expect(parseRally(null)).toBeNull();
  });

  it('refuses a broken save', () => {
    for (const broken of [
      undefined,
      { ...CALL, ants: [] },
      { ...CALL, ants: [3, 3] },
      { ...CALL, radiusMm: 0 },
      { ...CALL, x: Number.NaN },
      { ...CALL, loads: -1 },
    ]) {
      expect(() => parseRally(broken)).toThrow(SaveFormatError);
    }
  });
});
