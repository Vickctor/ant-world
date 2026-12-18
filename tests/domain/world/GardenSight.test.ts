import { SIGHT_BALANCE } from '@content/balance/sight';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { StateHasher } from '@domain/core/StateHasher';
import { GardenSight, isShown } from '@domain/world/GardenSight';
import { parseSight } from '@domain/world/parseSight';
import { describe, expect, it } from 'vitest';

const HALF = GARDEN_PATCH.sizeMm / 2;
const HOUR = 3_600_000;
const NOW = 500 * HOUR;

const fresh = () => new GardenSight(HALF, SIGHT_BALANCE);
/** The square the place (x, z) lies in. */
const squareAt = (sight: GardenSight, x: number, z: number) => {
  const k = (at: number) => Math.floor((at + HALF) / SIGHT_BALANCE.cellMm);
  return k(z) * sight.side + k(x);
};
const hash = (sight: GardenSight) => new StateHasher().add(sight).digest();

describe('GardenSight (MS-04)', () => {
  it('starts with the ground round the entrance, the rest unknown', () => {
    const sight = fresh();
    expect(sight.begun).toBe(false);
    sight.begin(0, 0, NOW);
    expect(sight.begun).toBe(true);
    expect(sight.clearness(squareAt(sight, 50, 50), NOW)).toBe(1);
    expect(sight.clearness(squareAt(sight, 200, 0), NOW)).toBe(0);
  });

  it('is clear where an ant walked, and fades back over a few hours', () => {
    const sight = fresh();
    sight.walk(-150, 120, NOW);
    const square = squareAt(sight, -150, 120);
    const { clearMs, fadeMs } = SIGHT_BALANCE;
    expect(sight.clearness(square, NOW + clearMs)).toBe(1);
    expect(sight.clearness(square, NOW + (clearMs + fadeMs) / 2)).toBeCloseTo(0.5);
    expect(sight.clearness(square, NOW + fadeMs)).toBe(0);
    expect(sight.clearness(squareAt(sight, 0, 0), NOW)).toBe(0);
  });

  it('takes an ant at the garden’s edge', () => {
    const sight = fresh();
    sight.walk(HALF, -HALF, NOW);
    expect(sight.clearness(sight.side - 1, NOW)).toBe(1);
  });

  it('ages a square the ants pass now and then the same in one long step as in many', () => {
    const run = (steps: number) => {
      const sight = fresh();
      sight.walkAll(NOW - 5 * HOUR);
      for (let k = 1; k <= steps; k++) {
        sight.passAway(0, 1.5 * HOUR, (6 * HOUR) / steps, NOW + (k * 6 * HOUR) / steps);
      }
      return NOW + 6 * HOUR - (sight.data().walked[0] ?? 0);
    };
    expect(run(72)).toBeCloseTo(run(1), 0);
    expect(run(1)).toBeLessThan(2 * HOUR);
  });

  it('keeps an insect for a while after the last look, the spider too (M5-02b)', () => {
    const sight = fresh();
    const beetle = { id: 7, kind: 'beetle' };
    expect(isShown(sight, beetle, NOW)).toBe(false);
    sight.seePrey(7, NOW);
    expect(isShown(sight, beetle, NOW + SIGHT_BALANCE.prey.keepMs)).toBe(true);
    expect(isShown(sight, beetle, NOW + SIGHT_BALANCE.prey.keepMs + 1)).toBe(false);
    expect(isShown(sight, { id: 8, kind: 'spider' }, NOW)).toBe(false);
    sight.seePrey(8, NOW);
    expect(isShown(sight, { id: 8, kind: 'spider' }, NOW)).toBe(true);
    expect(isShown(null, beetle, NOW)).toBe(true);
  });

  it('counts a new version only when more food is seen, and lets go of what is gone', () => {
    const sight = fresh();
    sight.seeFood(5);
    sight.seeFood(5);
    sight.seeFood(3);
    expect(sight.foodVersion).toBe(2);
    sight.seePrey(9, NOW);
    sight.forget(
      (id) => id === 3,
      () => false,
    );
    expect([sight.seesFood(5), sight.seesFood(3), sight.seesPrey(9, NOW)]).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('comes back from a save as it was', () => {
    const sight = fresh();
    sight.begin(0, 0, NOW);
    sight.walk(100, 100, NOW + HOUR);
    sight.seeFood(12);
    sight.seeFood(4);
    sight.seePrey(9, NOW);
    const saved = parseSight(JSON.parse(JSON.stringify(sight.data())));
    const back = new GardenSight(HALF, SIGHT_BALANCE, saved);
    expect(back.data()).toEqual(sight.data());
    expect(hash(back)).toBe(hash(sight));
    expect(hash(fresh())).not.toBe(hash(sight));
  });

  it('refuses a save that does not fit', () => {
    const good = fresh().data();
    expect(parseSight(null)).toBeNull();
    for (const bad of [
      { ...good, begun: 1 },
      { ...good, walked: [-1] },
      { ...good, food: ['a'] },
      { ...good, prey: [{ id: 1 }] },
    ]) {
      expect(() => parseSight(bad)).toThrow(/world\.sight/);
    }
  });

  it('tells explored from in sight: in sight a few minutes, explored for good (M5-02b)', () => {
    const sight = fresh();
    const square = squareAt(sight, -150, 120);
    expect([sight.explored(square), sight.inSight(square, NOW)]).toEqual([false, false]);
    expect(sight.clearness(square, NOW)).toBe(0);
    sight.walk(-150, 120, NOW);
    expect(sight.inSight(square, NOW + SIGHT_BALANCE.clearMs)).toBe(true);
    expect(sight.inSight(square, NOW + SIGHT_BALANCE.clearMs + 1)).toBe(false);
    expect(sight.explored(square)).toBe(true);
    expect(sight.squareAt(-150, 120)).toBe(square);
    expect(sight.squareAt(10 * HALF, -10 * HALF)).toBe(sight.side - 1);
  });

  it('finds an unexplored square away after one mean of search, the same in any steps', () => {
    const run = (steps: number, hours: number) => {
      const sight = fresh();
      for (let k = 1; k <= steps; k++) {
        sight.passAway(0, 2 * HOUR, (hours * HOUR) / steps, NOW + (k * hours * HOUR) / steps);
      }
      return sight;
    };
    expect(run(1, 1.9).explored(0)).toBe(false);
    expect(run(40, 1.9).explored(0)).toBe(false);
    const once = run(1, 5).data().walked[0] ?? 0;
    const many = run(60, 5).data().walked[0] ?? 0;
    expect(run(60, 5).explored(0)).toBe(true);
    expect(many).toBeCloseTo(once, -4);
  });
});

describe('GardenSight in the forest (M7-02)', () => {
  it('shows an older game only its old patch, not the forest round it', () => {
    const sight = new GardenSight(1_000, SIGHT_BALANCE);
    sight.walkAll(NOW, 250);
    const explored = Array.from({ length: sight.side ** 2 }, (_, k) => sight.explored(k));
    // The patch's edge lies half way through a forest square, so 26 a side, as the migration
    // to schema 47 keeps them.
    expect(explored.filter(Boolean)).toHaveLength(26 * 26);
    expect(sight.explored(0)).toBe(false);
    const middle = Math.floor(sight.side / 2);
    expect(sight.explored(middle * sight.side + middle)).toBe(true);
  });
});
