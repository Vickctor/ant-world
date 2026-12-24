import { APHID_BALANCE } from '@content/balance/aphids';
import { StateHasher } from '@domain/core/StateHasher';
import { MS_PER_DAY, MS_PER_HOUR } from '@domain/core/units';
import { AphidColonies, AphidColony, type SavedAphids } from '@domain/world/AphidColony';
import { describe, expect, it } from 'vitest';

const B = APHID_BALANCE;
/** A pool too large to fill, for the honeydew sums. */
const OPEN = { ...B, poolMaxMg: 1e9 };
const START = 1_800_000_000_000;

function colony(changes: Partial<SavedAphids> = {}): AphidColony {
  return new AphidColony({
    plant: 0,
    count: 12,
    honeydewMg: 0,
    known: false,
    worldMs: START,
    eggs: 0,
    stored: 0,
    ...changes,
  });
}

describe('AphidColony', () => {
  it('grows logistically towards the plant’s capacity', () => {
    const aphids = colony();
    aphids.advance(START + MS_PER_DAY, 0, B);
    // N(t) = K / (1 + (K/N0 − 1) e^(−rt))
    const k = B.capacity;
    expect(aphids.count).toBeCloseTo(k / (1 + (k / 12 - 1) * Math.exp(-B.growthPerDay)), 9);
    aphids.advance(START + 60 * MS_PER_DAY, 0, B);
    expect(aphids.count).toBeLessThanOrEqual(k);
    expect(aphids.count).toBeGreaterThan(k * 0.99);
    expect(aphids.shown).toBe(k);
  });

  it('comes out the same in one long step as in many short ones', () => {
    const once = colony();
    const often = colony();
    once.advance(START + 3 * MS_PER_DAY, 0.5, OPEN);
    for (let t = 1; t <= 3 * 24 * 60; t++) often.advance(START + t * 60_000, 0.5, OPEN);
    expect(often.count).toBeCloseTo(once.count, 9);
    expect(often.honeydewMg / once.honeydewMg).toBeCloseTo(1, 9);
  });

  it('gives honeydew by the aphid-hour, twice as much when fully tended', () => {
    const alone = colony({ count: B.capacity });
    const tended = colony({ count: B.capacity });
    alone.advance(START + MS_PER_HOUR, 0, OPEN);
    tended.advance(START + MS_PER_HOUR, 1, OPEN);
    // At capacity the number stays put: K aphids for an hour.
    expect(alone.honeydewMg).toBeCloseTo(B.capacity * B.honeydewMgPerHour, 9);
    expect(tended.honeydewMg).toBeCloseTo(alone.honeydewMg * B.tendedFactor, 9);
    // More than fully tended counts as fully.
    const crowded = colony({ count: B.capacity });
    crowded.advance(START + MS_PER_HOUR, 3, OPEN);
    expect(crowded.honeydewMg).toBeCloseTo(tended.honeydewMg, 9);
  });

  it('lets what the ants leave drip off above the pool’s limit, the same in any steps', () => {
    const once = colony();
    const often = colony();
    once.advance(START + 2 * MS_PER_DAY, 0, B);
    for (let t = 1; t <= 48; t++) often.advance(START + t * MS_PER_HOUR, 0, B);
    expect(once.honeydewMg).toBe(B.poolMaxMg);
    expect(often.honeydewMg).toBe(B.poolMaxMg);
  });

  it('loses some to the rain, the same in one long step as in many short ones', () => {
    // Washed off faster than they grow, as fast, and slower.
    const r = B.growthPerDay / MS_PER_DAY;
    for (const lossPerMs of [10 * r, r, 0.5 * r]) {
      const lot = { lossPerMs, honeydewFactor: 1.2 };
      const once = colony();
      const often = colony();
      once.advance(START + MS_PER_DAY, 0.5, OPEN, lot);
      for (let t = 1; t <= 24 * 60; t++) often.advance(START + t * 60_000, 0.5, OPEN, lot);
      expect(often.count).toBeCloseTo(once.count, 8);
      expect(often.honeydewMg / once.honeydewMg).toBeCloseTo(1, 8);
      expect(once.count).toBeGreaterThan(0);
    }
    const fair = colony();
    const washed = colony();
    fair.advance(START + MS_PER_DAY, 0, B);
    washed.advance(START + MS_PER_DAY, 0, B, { lossPerMs: 10 * r, honeydewFactor: 1 });
    expect(washed.count).toBeLessThan(12);
    expect(fair.count).toBeGreaterThan(12);
  });

  it('gives an ant what waits, up to what it can drink', () => {
    const aphids = colony({ honeydewMg: 0.5 });
    expect(aphids.milk(0.3)).toBeCloseTo(0.3, 12);
    expect(aphids.milk(0.3)).toBeCloseTo(0.2, 12);
    expect(aphids.milk(0.3)).toBe(0);
    expect(aphids.honeydewMg).toBeCloseTo(0, 12);
  });

  it('starts counting at its first look, and only moves its mark when the clock goes back', () => {
    const fresh = colony({ worldMs: null });
    fresh.advance(START, 1, B);
    expect(fresh.count).toBe(12);
    expect(fresh.worldMs).toBe(START);
    const aphids = colony();
    aphids.advance(START - MS_PER_HOUR, 1, B);
    expect(aphids.count).toBe(12);
    expect(aphids.honeydewMg).toBe(0);
    expect(aphids.worldMs).toBe(START - MS_PER_HOUR);
  });

  it('wants tenders by its number', () => {
    expect(colony({ count: 12 }).tendersWanted(B)).toBe(Math.round(12 * B.antsPerAphid));
    expect(colony({ count: 1 }).tendersWanted(B)).toBe(1);
  });

  it('is found once', () => {
    const aphids = colony();
    expect(aphids.discover()).toBe(true);
    expect(aphids.discover()).toBe(false);
    expect(aphids.known).toBe(true);
  });

  it('saves what it loads, hashes all of it, and refuses nonsense', () => {
    const saved: SavedAphids = {
      plant: 2,
      count: 31.5,
      honeydewMg: 0.25,
      known: true,
      worldMs: START,
      eggs: 7.5,
      stored: 3,
    };
    const aphids = new AphidColony(saved);
    expect(aphids.data()).toEqual(saved);
    const hash = new StateHasher().add(aphids).digest();
    aphids.milk(0.1);
    expect(new StateHasher().add(aphids).digest()).not.toBe(hash);
    expect(() => colony({ count: -1 })).toThrow(RangeError);
    expect(() => colony({ eggs: Number.NaN })).toThrow(RangeError);
    expect(() => colony({ honeydewMg: -1 })).toThrow(RangeError);
    expect(() => colony({ plant: 1.5 })).toThrow(RangeError);
  });
});

describe('AphidColonies', () => {
  it('starts every plant with a colony nobody knows of yet', () => {
    const aphids = AphidColonies.fresh(2, B);
    expect(aphids.colonies.map((c) => c.data())).toEqual([
      { plant: 0, count: B.start, honeydewMg: 0, known: false, worldMs: null, eggs: 0, stored: 0 },
      { plant: 1, count: B.start, honeydewMg: 0, known: false, worldMs: null, eggs: 0, stored: 0 },
    ]);
    expect(aphids.byPlant(1)?.plant).toBe(1);
    expect(aphids.byPlant(5)).toBeNull();
    expect(new AphidColonies(aphids.save()).save()).toEqual(aphids.save());
  });

  it('leaves the plants past `withAphids` empty, and settles a known colony there (M2-08b)', () => {
    const aphids = AphidColonies.fresh(2, B, 1);
    expect(aphids.byPlant(1)).toBeNull();
    const version = aphids.version;
    const settled = aphids.settle(1, 6, 1_000);
    expect(settled.data()).toEqual({
      plant: 1,
      count: 6,
      honeydewMg: 0,
      known: true,
      worldMs: 1_000,
      eggs: 0,
      stored: 0,
    });
    expect(aphids.byPlant(1)).toBe(settled);
    expect(aphids.version).toBeGreaterThan(version);
    expect(() => aphids.settle(1, 6, 1_000)).toThrow(RangeError);
    // The save keeps it, and a garden saved without it loads with the plant empty.
    expect(new AphidColonies(aphids.save()).byPlant(1)?.count).toBe(6);
  });

  it('gives some aphids away, never all (M2-08b)', () => {
    const colony = AphidColonies.fresh(1, B).byPlant(0);
    colony?.give(5);
    expect(colony?.count).toBe(B.start - 5);
    expect(() => colony?.give(B.start)).toThrow(RangeError);
    expect(() => colony?.give(-1)).toThrow(RangeError);
  });

  it('keeps one colony per plant', () => {
    const one = {
      plant: 0,
      count: 1,
      honeydewMg: 0,
      known: false,
      worldMs: null,
      eggs: 0,
      stored: 0,
    };
    expect(() => new AphidColonies([one, one])).toThrow(RangeError);
  });

  it('marks a change the view shows with a new version', () => {
    const aphids = AphidColonies.fresh(1, B);
    const version = aphids.version;
    aphids.touch();
    expect(aphids.version).toBe(version + 1);
  });
});
