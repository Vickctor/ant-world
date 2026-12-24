import { DIFFICULTIES } from '@content/balance/difficulty';
import { GROUNDS_BALANCE } from '@content/balance/grounds';
import { StateHasher } from '@domain/core/StateHasher';
import { MS_PER_DAY } from '@domain/core/units';
import { ForageGrounds, type SavedGrounds } from '@domain/world/ForageGrounds';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { describe, expect, it } from 'vitest';

const NORMAL = DIFFICULTIES.normal.foraging;
const { protein } = GROUNDS_BALANCE.capacityMg;

function grounds(saved?: SavedGrounds, rules: typeof NORMAL | { wear: 0; scattered: 1 } = NORMAL) {
  return new ForageGrounds(GROUNDS_BALANCE, rules, 11, saved);
}

describe('ForageGrounds', () => {
  it('has the nest in the middle of its middle area', () => {
    const g = grounds();
    expect([g.middleX(g.home), g.middleZ(g.home)]).toEqual([0, 0]);
    expect(g.areaAt(-499, 499)).toBe(g.home);
    expect(g.areaAt(501, 0)).toBe(g.home + 1);
    expect(g.areaAt(20_000, 0)).toBe(-1);
    expect(g.richness(g.home)).toBe(1);
  });

  it('gives every other area its own luck, the same in every game of the seed', () => {
    const [least, most] = GROUNDS_BALANCE.fertility;
    const g = grounds();
    const rich = Array.from({ length: g.count }, (_, k) => g.fertility(k));
    expect(Math.min(...rich)).toBeGreaterThanOrEqual(least);
    expect(Math.max(...rich)).toBeLessThanOrEqual(most);
    expect(new Set(rich).size).toBeGreaterThan(300);
    expect(grounds().fertility(7)).toBe(rich[7]);
  });

  it('grows poorer by what is carried off, down to nothing, and only there', () => {
    const g = grounds();
    g.harvest(0, 0, 0, protein / 2);
    expect(g.richness(g.home)).toBeCloseTo(0.5);
    g.harvest(0, 0, 0, protein * 5);
    expect(g.richness(g.home)).toBe(0);
    expect(g.tired(g.home + 1)).toBe(0);
  });

  it('gives a big colony more on its chosen area, which tires the slower for it (M8-05)', () => {
    const { aboveLevel, more } = GROUNDS_BALANCE.bigColony;
    const g = grounds();
    g.choose(g.home + 1);
    g.grow(aboveLevel);
    expect([g.plenty, g.fruitChance]).toEqual([1, 0]);
    g.grow(aboveLevel + 2);
    expect(g.plenty).toBeCloseTo(1 + 2 * more);
    g.harvest(1_000, 0, 0, protein / 2);
    g.harvest(0, 0, 0, protein / 2);
    expect(g.tired(g.home)).toBeCloseTo(0.5);
    expect(g.tired(g.home + 1)).toBeCloseTo(0.5 / g.fertility(g.home + 1) / g.plenty);
  });

  it('never tires where the mode says so', () => {
    const g = grounds(undefined, { wear: 0, scattered: 1 });
    g.harvest(0, 0, 100, 100);
    expect(g.richness(g.home)).toBe(1);
  });

  it('recovers by halves, in one long step as in many short ones', () => {
    const [long, short] = [grounds(), grounds()];
    const ms = GROUNDS_BALANCE.recoverHalfDays * MS_PER_DAY;
    for (const g of [long, short]) g.harvest(0, 0, 0, protein);
    long.recover(ms);
    for (let k = 0; k < 100; k++) short.recover(ms / 100);
    expect(long.tired(long.home)).toBeCloseTo(0.5);
    expect(short.tired(short.home)).toBeCloseTo(0.5);
  });

  it('sends the gatherers to the chosen area as a gather mark would', () => {
    const g = grounds();
    const marks = new MarkRegistry(null, [], g);
    expect(marks.gatherPlaces).toBe(0);
    g.choose(g.home + 1);
    expect(marks.gatherPlaces).toBe(1);
    expect(marks.gatherPlace(0)).toEqual({ x: 1000, z: 0, radiusMm: 500 });
    expect(marks.covers('gather', 1100, 0)).toBe(true);
    expect(marks.covers('gather', 0, 0)).toBe(false);
    g.choose(g.home);
    expect(g.chosen).toBeNull();
    expect(marks.covers('gather', 0, 0)).toBe(false);
  });

  it('saves and hashes what it holds', () => {
    const g = grounds();
    g.choose(5);
    g.harvest(0, 0, 0, protein / 4);
    const back = grounds(g.data());
    expect(back.data()).toEqual(g.data());
    const hash = (x: ForageGrounds) => new StateHasher().add(x).digest();
    expect(hash(back)).toBe(hash(g));
    expect(hash(grounds())).not.toBe(hash(g));
  });
});
