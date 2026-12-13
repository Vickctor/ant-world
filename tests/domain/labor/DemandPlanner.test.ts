import { APHID_BALANCE } from '@content/balance/aphids';
import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { DemandPlanner } from '@domain/labor/DemandPlanner';
import { JobBoard } from '@domain/labor/JobBoard';
import { foodNatures } from '@domain/labor/WorldOps';
import { AphidColonies } from '@domain/world/AphidColony';
import { FoodItem, type FoodItemData, type FoodLoad } from '@domain/world/FoodItem';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';

const NATURES = foodNatures(FOOD_BALANCE.kinds);
const planner = new DemandPlanner(NATURES, LABOR_BALANCE, APHID_BALANCE);

function piece(id: number, kind: FoodItemData['kind'], changes: Partial<FoodItemData> = {}) {
  const k = FOOD_BALANCE.kinds[kind];
  return new FoodItem({
    id,
    kind,
    scale: 1,
    x: 0,
    z: 0,
    yaw: 0,
    appearedAt: 0,
    freshUntil: 1e9,
    goneAt: 2e9,
    spoiled: false,
    sugarMg: k.sugarMg,
    proteinMg: k.proteinMg,
    takenMg: 0,
    ...changes,
  });
}

describe('DemandPlanner', () => {
  it('carries solid food in bites and liquid food in the crop', () => {
    expect(planner.carryOf('biscuit')).toBe('bite');
    expect(planner.carryOf('apple')).toBe('crop');
    expect(planner.freshLoadMg('biscuit')).toBe(LABOR_BALANCE.carry.biteMg);
    expect(planner.freshLoadMg('honeydew')).toBe(LABOR_BALANCE.carry.cropMg);
    // A biscuit crumb is three bites; its food goes with its mass.
    const biscuit = FOOD_BALANCE.kinds.biscuit;
    expect(planner.tripMg('biscuit') * 3).toBeCloseTo(biscuit.sugarMg + biscuit.proteinMg, 9);
  });

  it('gives a job as many places as fit around the food and as it has trips left', () => {
    // A biscuit crumb: three trips, though five ants would fit around it.
    const crumb = piece(1, 'biscuit');
    expect(planner.slotsFor(crumb)).toBe(3);
    const load: FoodLoad = { sugarMg: 0, proteinMg: 0 };
    crumb.take(planner.tripMg('biscuit') * 2, load);
    expect(planner.slotsFor(crumb)).toBe(1);
    // An apple slice: hundreds of trips, but only so many ants fit around it.
    expect(planner.slotsFor(piece(2, 'apple'))).toBe(LABOR_BALANCE.maxSlots);
    // A small, nearly drunk drop still has one place.
    expect(planner.slotsFor(piece(3, 'honeydew', { scale: 0.75, sugarMg: 0.001 }))).toBe(1);
  });

  it('takes jobs off for food that spoiled, was eaten up or went, and resizes the rest', () => {
    const food = new SurfaceFood();
    const crumb = piece(10, 'biscuit');
    const apple = piece(20, 'apple');
    const drop = piece(30, 'honeydew');
    for (const item of [crumb, apple, drop]) food.add(item);
    const jobs = new JobBoard();
    const onCrumb = jobs.post('haul', 10, 3);
    jobs.post('haul', 20, 12);
    jobs.post('haul', 30, 2);
    jobs.post('haul', 40, 1);
    apple.spoil();
    const load: FoodLoad = { sugarMg: 0, proteinMg: 0 };
    crumb.take(planner.tripMg('biscuit'), load);
    planner.update(jobs, food, null);
    expect(jobs.jobs.map((job) => job.target)).toEqual([10, 30]);
    expect(onCrumb.slots).toBe(2);
    drop.take(1, load);
    planner.update(jobs, food, null);
    expect(jobs.jobs.map((job) => job.target)).toEqual([10]);
  });

  it('gives the aphids as many tenders as their number wants, and drops unknown ones', () => {
    const aphids = new AphidColonies([
      { plant: 0, count: 40, honeydewMg: 0, known: true, worldMs: null },
      { plant: 1, count: 1_000, honeydewMg: 0, known: true, worldMs: null },
      { plant: 2, count: 12, honeydewMg: 0, known: false, worldMs: null },
    ]);
    const jobs = new JobBoard();
    const forty = jobs.post('tendAphids', 0, 1);
    const crowd = jobs.post('tendAphids', 1, 1);
    jobs.post('tendAphids', 2, 1);
    jobs.post('tendAphids', 9, 1);
    planner.update(jobs, new SurfaceFood(), aphids);
    // 40 aphids want six tenders; a huge colony no more than the plant's limit.
    expect(forty.slots).toBe(Math.round(40 * APHID_BALANCE.antsPerAphid));
    expect(crowd.slots).toBe(LABOR_BALANCE.tend.maxSlots);
    // Aphids nobody knows of, or none at all, have no job.
    expect(jobs.jobs.map((job) => job.target)).toEqual([0, 1]);
    planner.update(jobs, new SurfaceFood(), null);
    expect(jobs.jobs).toEqual([]);
  });
});
