import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { Trail } from '@domain/trail/Trail';
import { Trails } from '@domain/trail/Trails';
import { trailPath } from '@domain/trail/trailPath';
import { describe, expect, it } from 'vitest';

const B = DIRECTIVES_BALANCE.trails;
const data = (strength = 0, layers: number[] = [], slot = 1) => ({
  ...{ slot, strength, layers, laidMm: 0, roof: null },
  points: [0, 0, 20, 0, 40, 0, 40, 30],
});
const trail = (strength = 0) => new Trail(data(strength), B);

describe('Trail', () => {
  it('is a plan until an ant lays it, and each more ant lays it stronger', () => {
    const made = trail();
    expect([made.laid, made.boost(0), made.pull(), made.lengthMm]).toEqual([false, 1, 1, 70]);
    made.tread(500);
    expect(made.laid).toBe(false);
    made.send([7, 8, 9]);
    made.finish(7);
    expect(made.strength).toBeCloseTo(0.45, 9);
    made.finish(8);
    made.finish(9);
    expect(made.strength).toBeGreaterThan(0.8);
    expect(made.layers).toEqual([]);
  });

  it('speeds the ants up by at most a quarter', () => {
    expect(trail(1).boost(0)).toBeCloseTo(1.25, 9);
    expect(trail(0.4).boost(0)).toBeCloseTo(1.1, 9);
    // Route knowledge adds to the gain (M5-04).
    expect(trail(1).boost(0.2)).toBeCloseTo(1.45, 9);
  });

  it('fades and is strengthened alike in one long step and in many short ones', () => {
    const once = trail(0.5);
    const often = trail(0.5);
    once.fade(600_000, B.lifeMs);
    for (let k = 0; k < 600; k++) often.fade(1_000, B.lifeMs);
    expect(often.strength).toBeCloseTo(once.strength, 9);
    once.tread(140);
    for (let k = 0; k < 1_400; k++) often.tread(0.1);
    expect(often.strength).toBeCloseTo(once.strength, 9);
    expect(once.strength).toBeLessThan(1);
  });

  it('is gone in one to two hours when nobody uses it, in rain within half an hour', () => {
    const hours = (life: number) => (Math.log(0.83 / B.goneAt) * life) / 3_600_000;
    expect(hours(B.lifeMs)).toBeGreaterThan(1);
    expect(hours(B.lifeMs)).toBeLessThan(2);
    expect(hours(B.rainLifeMs)).toBeLessThan(0.5);
  });
});

describe('Trails', () => {
  it('knows who lays which, and when the ways change', () => {
    const trails = new Trails([], B);
    trails.draw(1, data().points);
    const [made] = trails.list;
    if (!made) throw new Error('drawn');
    trails.send(made, [5, 6]);
    expect([trails.size, trails.has(5), trails.laidBy(6), trails.version]).toEqual([
      ...[2, true, made, 0],
    ]);
    expect(trails.finish(5)).toBe(true);
    expect(trails.finish(6)).toBe(false);
    expect([trails.size, trails.version]).toEqual([0, 1]);
    trails.end(made);
    expect([trails.version, trails.list.length, trails.freeSlot(3)]).toEqual([2, 0, 1]);
  });

  it('leads to what lies near its end, along a way not much longer than the straight one', () => {
    const trails = new Trails([data(0.5), { ...data(0.9), slot: 2 }], B);
    expect(trails.leadingTo(50, 40)?.slot).toBe(2);
    expect(trails.leadingTo(40, 31 + B.endReachMm)).toBeNull();
    expect(trails.takenTo(40, 30, 60)?.slot).toBe(2);
    expect(trails.takenTo(40, 30, 50)).toBeNull();
    expect(new Trails([data(0)], B).leadingTo(40, 30)).toBeNull();
  });

  it('comes back from its data as it was', () => {
    const trails = new Trails([data(0.5, [3]), { ...data(0, [4, 5]), slot: 3 }], B);
    expect(new Trails(trails.data(), B).data()).toEqual(trails.data());
    expect(trails.freeSlot(3)).toBe(2);
    expect(() => new Trails([data(), data()], B)).toThrow(RangeError);
  });
});

describe('trailPath', () => {
  const shape = { spacingMm: 20, lengthMm: [60, 100] } as const;

  it('starts at the entrance, with evenly spaced points to the very end', () => {
    const path = trailPath({ x: 10, z: 0 }, [40, 0, 41, 0, 80, 0], shape);
    expect(path?.map(Math.round)).toEqual([10, 0, 30, 0, 50, 0, 70, 0, 80, 0]);
  });

  it('refuses a short line, and cuts a long one', () => {
    expect(trailPath({ x: 0, z: 0 }, [59, 0], shape)).toBeNull();
    expect(trailPath({ x: 0, z: 0 }, [], shape)).toBeNull();
    expect(trailPath({ x: 0, z: 0 }, [0, 500], shape)?.slice(-2).map(Math.round)).toEqual([0, 100]);
  });
});
