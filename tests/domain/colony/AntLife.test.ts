import { AntLife, LIFE_DEEDS, NEW_LIFE, type SavedLife } from '@domain/colony/AntLife';
import { StateHasher } from '@domain/core/StateHasher';
import { describe, expect, it } from 'vitest';

const hash = (life: AntLife) => new StateHasher().add(life).digest();

/** A life with something in every field. */
const FULL: SavedLife = {
  loads: 7,
  milkings: 3,
  feedings: 12,
  cleanings: 2,
  pellets: 40,
  led: 0,
  outsideMs: 86_400_000,
  chillMs: 0,
  firstOutAt: -5_000,
  firstLoadAt: 0,
  firstMilkingAt: 9_000,
};

describe('AntLife', () => {
  it('starts with nothing done and no firsts', () => {
    const life = new AntLife();
    expect(life.data()).toEqual(NEW_LIFE);
    expect([life.firstOutAt, life.firstLoadAt, life.firstMilkingAt]).toEqual([null, null, null]);
  });

  it('counts every deed', () => {
    const life = new AntLife();
    life.did('loads', 10);
    life.did('loads', 20);
    life.did('milkings', 30);
    life.did('feedings', 40);
    life.did('feedings', 50);
    life.did('feedings', 60);
    life.did('cleanings', 70);
    life.did('pellets', 80, 15);
    expect(LIFE_DEEDS.map((deed) => life[deed])).toEqual([2, 1, 3, 1, 15, 0]);
  });

  it('remembers when it first carried a load and first milked, and only the first time', () => {
    const life = new AntLife();
    life.did('feedings', 5);
    life.did('cleanings', 6);
    expect([life.firstLoadAt, life.firstMilkingAt]).toEqual([null, null]);
    life.did('loads', 100);
    life.did('milkings', 250);
    life.did('loads', 300);
    life.did('milkings', 400);
    expect([life.firstLoadAt, life.firstMilkingAt]).toEqual([100, 250]);
  });

  it('adds up the time spent outside, and remembers the first trip out', () => {
    const life = new AntLife();
    life.outside(1_500, 40);
    life.outside(500, 90);
    expect(life.outsideMs).toBe(2_000);
    expect(life.firstOutAt).toBe(40);
    expect(life.firstLoadAt).toBeNull();
  });

  it('keeps a first that happened at time zero, or before the game began', () => {
    const atZero = new AntLife();
    atZero.outside(1, 0);
    atZero.did('loads', 0);
    expect([atZero.firstOutAt, atZero.firstLoadAt]).toEqual([0, 0]);
    atZero.outside(1, 99);
    expect(atZero.firstOutAt).toBe(0);
    expect(new AntLife(FULL).firstOutAt).toBe(-5_000);
  });

  it('comes back from its save data as it was', () => {
    const life = new AntLife(FULL);
    expect(life.data()).toEqual(FULL);
    expect(hash(new AntLife(life.data()))).toBe(hash(life));
    // A restored life goes on counting, and keeps its firsts.
    life.did('loads', 99_999);
    life.outside(1_000, 99_999);
    expect(life.data()).toEqual({ ...FULL, loads: 8, outsideMs: 86_401_000 });
  });

  it('gives its data as a copy', () => {
    const life = new AntLife();
    const before = life.data();
    life.did('cleanings', 1);
    expect(before).toEqual(NEW_LIFE);
    expect(NEW_LIFE.cleanings).toBe(0);
  });

  it.each([
    ['a negative count', { loads: -1 }],
    ['a fraction of a deed', { feedings: 1.5 }],
    ['a count that is not a number', { milkings: Number.NaN }],
    ['a negative time outside', { outsideMs: -1 }],
    ['a time outside that is not a number', { outsideMs: Number.NaN }],
  ])('refuses %s', (_name, change) => {
    expect(() => new AntLife({ ...NEW_LIFE, ...change })).toThrow(RangeError);
  });

  it('hashes every counter and every first', () => {
    const base = hash(new AntLife(FULL));
    expect(hash(new AntLife({ ...FULL }))).toBe(base);
    const changes: Partial<SavedLife>[] = [
      { loads: 8 },
      { milkings: 4 },
      { feedings: 13 },
      { cleanings: 3 },
      { outsideMs: 86_400_001 },
      { firstOutAt: -4_999 },
      { firstLoadAt: 1 },
      { firstMilkingAt: null },
    ];
    for (const change of changes) {
      expect(hash(new AntLife({ ...FULL, ...change }))).not.toBe(base);
    }
  });
});
