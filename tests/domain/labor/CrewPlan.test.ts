import { type CrewConditions, CrewPlan } from '@domain/labor/CrewPlan';
import { type ShareTable, WorkShares } from '@domain/labor/WorkShares';
import { describe, expect, it } from 'vitest';

const DEFAULT: ShareTable = {
  forage: 15,
  tend: 10,
  clean: 5,
  dig: 0,
  scout: 5,
  nurse: 35,
  guard: 0,
  reserve: 30,
};
const DAY: CrewConditions = { outsideShare: 1, sheltering: false, help: null, rally: false };

function plan(workers: number, conditions: Partial<CrewConditions> = {}, shares = DEFAULT) {
  const crew = new CrewPlan();
  crew.update(workers, new WorkShares(shares), { ...DAY, ...conditions });
  return crew;
}

/** [forage, tend, clean, scout], those out, nurses, resting, helpers. */
const row = (p: CrewPlan) => [
  [p.work(0), p.work(1), p.work(2), p.scouts],
  p.outside,
  p.nurses,
  p.resting,
  p.helpers,
];

describe('CrewPlan', () => {
  it('splits the whole colony into whole workers by the player’s shares', () => {
    // 100 workers: the shares themselves.
    expect(row(plan(100))).toEqual([[15, 10, 5, 5], 35, 35, 30, 0]);
    // 12 workers: 1.8 / 1.2 / 0.6 / 0.6 / 4.2 / 3.6, every share above 0% gets one.
    expect(row(plan(12))).toEqual([[2, 1, 1, 1], 5, 4, 3, 0]);
    // Every worker is somewhere.
    for (const workers of [1, 7, 12, 40, 150, 301]) {
      const p = plan(workers);
      expect(p.outside + p.nurses + p.resting).toBe(workers);
    }
  });

  it('borrows of the outside works what the squads have beyond the reserve (M8-15)', () => {
    // 30 free: 40 in squads take 10 of the 35 outside, from each work its part; no nurse goes.
    expect(row(plan(100, { squads: 30 }))).toEqual([[15, 10, 5, 5], 35, 35, 0, 0]);
    expect(row(plan(100, { squads: 40 }))).toEqual([[11, 7, 4, 3], 25, 35, 0, 0]);
    expect(row(plan(100, { squads: 90 }))).toEqual([[0, 0, 0, 0], 0, 35, 0, 0]);
  });

  it('lets only gatherers and tenders out under a roof in rain (M8-02)', () => {
    expect(plan(100, { sheltering: true }).outside).toBe(0);
    const dry = plan(100, { sheltering: true, dryWays: true });
    expect(row(dry)).toEqual([[15, 10, 0, 0], 25, 35, 40, 0]);
  });

  it('sends fewer out at night, always one, and keeps the rest in to rest', () => {
    const night = plan(100, { outsideShare: 0.5 });
    expect(night.outside).toBe(18);
    expect(night.nurses).toBe(35);
    expect(night.resting).toBe(47);
    expect(plan(100, { outsideShare: 0.001 }).outside).toBe(1);
  });

  it('sends nobody out in the rain, and keeps the nurses at work', () => {
    expect(row(plan(100, { sheltering: true }))).toEqual([[0, 0, 0, 0], 0, 35, 65, 0]);
  });

  it('sends the reserve out for the urgent work, the split left as it is', () => {
    const shares = new WorkShares(DEFAULT);
    const crew = new CrewPlan();
    crew.update(100, shares, { ...DAY, help: 'forage' });
    expect(row(crew)).toEqual([[45, 10, 5, 5], 65, 35, 0, 30]);
    crew.update(100, shares, { ...DAY, help: 'clean' });
    expect(row(crew)).toEqual([[15, 10, 35, 5], 65, 35, 0, 30]);
    expect(shares.ratio()).toEqual(DEFAULT);
    // A note's rally sends them to forage.
    expect(row(plan(100, { rally: true }))).toEqual([[45, 10, 5, 5], 65, 35, 0, 30]);
  });

  it('leaves the squads’ ants out of the reserve, also when it goes out to help', () => {
    expect(row(plan(100, { squads: 12 }))).toEqual([[15, 10, 5, 5], 35, 35, 18, 0]);
    expect(row(plan(100, { squads: 12, help: 'forage' }))).toEqual([[33, 10, 5, 5], 53, 35, 0, 18]);
    expect(plan(100, { squads: 50 }).resting).toBe(0);
  });

  it('follows the player’s change of the split', () => {
    const shares = new WorkShares(DEFAULT);
    const crew = new CrewPlan();
    crew.update(100, shares, DAY);
    shares.set({
      forage: 50,
      tend: 0,
      clean: 0,
      dig: 0,
      scout: 0,
      nurse: 50,
      guard: 0,
      reserve: 0,
    });
    crew.update(100, shares, DAY);
    expect(row(crew)).toEqual([[50, 0, 0, 0], 50, 50, 0, 0]);
    // Nothing outside: nobody goes out, even at night's one.
    shares.set({
      forage: 0,
      tend: 0,
      clean: 0,
      dig: 0,
      scout: 0,
      nurse: 50,
      guard: 0,
      reserve: 50,
    });
    crew.update(100, shares, { ...DAY, outsideShare: 0.5 });
    expect(crew.outside).toBe(0);
  });
});
