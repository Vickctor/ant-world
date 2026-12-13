import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { Colony } from '@domain/colony/Colony';
import { NeedsEvaluator, type NeedsScale } from '@domain/colony/NeedsEvaluator';
import { Stores } from '@domain/colony/Stores';
import { MS_PER_DAY } from '@domain/core/units';
import { AntAgents, TASK_SCOUT } from '@domain/labor/AntAgents';
import { JobBoard } from '@domain/labor/JobBoard';
import {
  CHOICE_JOB,
  CHOICE_NEST,
  CHOICE_SCOUT,
  LaborAllocator,
} from '@domain/labor/LaborAllocator';
import { AphidColonies } from '@domain/world/AphidColony';
import { FoodItem, type FoodKind } from '@domain/world/FoodItem';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { SPECIES } from '../../support/ruleFixtures';

const SCALE: NeedsScale = { fullBioDays: 40, lowBelow: 35, criticalBelow: 15 };
const ENTRANCE = { x: 0, z: 0 };
const allocator = new LaborAllocator(
  SPECIES,
  new NeedsEvaluator(SPECIES, SCALE),
  LABOR_BALANCE,
  ENTRANCE,
);
/** Old enough that every worker forages gladly. */
const LATER = 200 * MS_PER_DAY;
const OUTSIDE = { outside: true, x: 0, z: 0 };

/** The starting colony with `sugarDays` and `proteinDays` of its use in store (40 is full). */
function colony(sugarDays = 40, proteinDays = sugarDays): Colony {
  const { population } = testColony();
  return new Colony(
    population,
    new Stores({
      sugar: SPECIES.colonyNeed(population, 'sugar') * sugarDays,
      protein: SPECIES.colonyNeed(population, 'protein') * proteinDays,
    }),
  );
}

function piece(id: number, kind: FoodKind, x: number, z = 0): FoodItem {
  const k = FOOD_BALANCE.kinds[kind];
  return new FoodItem({
    id,
    kind,
    scale: 1,
    x,
    z,
    yaw: 0,
    appearedAt: 0,
    freshUntil: 1e12,
    goneAt: 2e12,
    spoiled: false,
    sugarMg: k.sugarMg,
    proteinMg: k.proteinMg,
    takenMg: 0,
  });
}

/** The workers' indices, oldest first (ties: the lower id). */
function oldestFirst(agents: AntAgents): number[] {
  const workers: number[] = [];
  for (let i = 0; i < agents.count; i++) if (agents.caste(i) === 'worker') workers.push(i);
  return workers.sort(
    (a, b) =>
      (agents.bornAt[a] ?? 0) - (agents.bornAt[b] ?? 0) ||
      (agents.ids[a] ?? 0) - (agents.ids[b] ?? 0),
  );
}

describe('LaborAllocator', () => {
  it('sends a quarter of the workers out, up to half once food is known and stores run low', () => {
    const jobs = new JobBoard();
    // Twelve workers.
    expect(allocator.outsideCap(colony(), jobs)).toBe(3);
    expect(allocator.outsideCap(colony(0), jobs)).toBe(3);
    jobs.post('haul', 1, 3);
    // Food known, stores full: at least `foundFloor` of the way.
    expect(allocator.outsideCap(colony(), jobs)).toBe(4);
    // Food known, a store empty: half.
    expect(allocator.outsideCap(colony(40, 0), jobs)).toBe(6);
    expect(allocator.urgency(colony(20), 'sugar')).toBeCloseTo(0.5, 9);
  });

  it('lets the oldest workers go out, never the queen', () => {
    const agents = new AntAgents(colony());
    const order = oldestFirst(agents);
    for (let i = 0; i < agents.count; i++) {
      expect(allocator.goesOut(agents, i, 3)).toBe(order.slice(0, 3).includes(i));
    }
    const queen = agents.ids.indexOf(1);
    expect(agents.caste(queen)).toBe('queen');
    expect(allocator.goesOut(agents, queen, 99)).toBe(false);
  });

  it('scouts while there is no work, and keeps the young at home', () => {
    const c = colony();
    const agents = new AntAgents(c);
    const jobs = new JobBoard();
    const food = new SurfaceFood();
    const [oldest, , , fourth] = oldestFirst(agents);
    if (oldest === undefined || fourth === undefined) throw new Error('workers expected');
    expect(allocator.choose(agents, oldest, OUTSIDE, c, jobs, { food, aphids: null }, LATER)).toBe(
      CHOICE_SCOUT,
    );
    expect(allocator.choose(agents, fourth, OUTSIDE, c, jobs, { food, aphids: null }, LATER)).toBe(
      CHOICE_NEST,
    );
    // All three out there scout already: the cap is reached by number, not by task.
    for (const i of oldestFirst(agents).slice(0, 3)) agents.task[i] = TASK_SCOUT;
    expect(allocator.choose(agents, oldest, OUTSIDE, c, jobs, { food, aphids: null }, LATER)).toBe(
      CHOICE_NEST,
    );
  });

  it('takes a place on the best job while it has one, and scouts or stays in when full', () => {
    const c = colony();
    const agents = new AntAgents(c);
    const jobs = new JobBoard();
    const food = new SurfaceFood();
    food.add(piece(10, 'biscuit', 50));
    const job = jobs.post('haul', 10, 1);
    const [a, b, s] = oldestFirst(agents);
    if (a === undefined || b === undefined || s === undefined) throw new Error('workers');
    agents.task[s] = TASK_SCOUT;
    expect(allocator.choose(agents, a, OUTSIDE, c, jobs, { food, aphids: null }, LATER)).toBe(
      CHOICE_JOB,
    );
    expect(allocator.chosen).toBe(job);
    expect(job.taken).toBe(1);
    // The job is full; with one scout out of four, and two wanted, it scouts.
    expect(allocator.choose(agents, b, OUTSIDE, c, jobs, { food, aphids: null }, LATER)).toBe(
      CHOICE_SCOUT,
    );
    expect(allocator.chosen).toBeNull();
    expect(job.taken).toBe(1);
  });

  it('keeps one scout out while there is work', () => {
    const c = colony();
    const agents = new AntAgents(c);
    const jobs = new JobBoard();
    const food = new SurfaceFood();
    food.add(piece(10, 'apple', 50));
    jobs.post('haul', 10, 12);
    const [a] = oldestFirst(agents);
    if (a === undefined) throw new Error('workers');
    expect(allocator.choose(agents, a, OUTSIDE, c, jobs, { food, aphids: null }, LATER)).toBe(
      CHOICE_SCOUT,
    );
  });

  it('weighs the food the colony lacks, and the nearer food', () => {
    const c = colony(5, 40);
    const agents = new AntAgents(c);
    const jobs = new JobBoard();
    const food = new SurfaceFood();
    // Sugar runs low: the biscuit beats the insect at the same distance…
    food.add(piece(10, 'insect', 80));
    food.add(piece(20, 'biscuit', -80));
    jobs.post('haul', 10, 3);
    const onBiscuit = jobs.post('haul', 20, 3);
    const [a, s] = oldestFirst(agents);
    if (a === undefined || s === undefined) throw new Error('workers');
    agents.task[s] = TASK_SCOUT;
    expect(allocator.demand(c, food.byId(20) as FoodItem)).toBeGreaterThan(
      allocator.demand(c, food.byId(10) as FoodItem),
    );
    expect(allocator.choose(agents, a, OUTSIDE, c, jobs, { food, aphids: null }, LATER)).toBe(
      CHOICE_JOB,
    );
    expect(allocator.chosen).toBe(onBiscuit);
    // …but not when it is much farther away.
    const near = colony();
    const j2 = new JobBoard();
    const f2 = new SurfaceFood();
    f2.add(piece(10, 'biscuit', 20));
    f2.add(piece(20, 'biscuit', -400));
    const onNear = j2.post('haul', 10, 3);
    j2.post('haul', 20, 3);
    expect(allocator.choose(agents, a, OUTSIDE, near, j2, { food: f2, aphids: null }, LATER)).toBe(
      CHOICE_JOB,
    );
    expect(allocator.chosen).toBe(onNear);
  });

  it('sends ants to tend known aphids, the nearer plant first', () => {
    const plants = [
      { x: 300, z: 0 },
      { x: 40, z: 0 },
    ];
    const tending = new LaborAllocator(
      SPECIES,
      new NeedsEvaluator(SPECIES, SCALE),
      LABOR_BALANCE,
      ENTRANCE,
      plants,
    );
    const c = colony(10);
    const agents = new AntAgents(c);
    const [a, b, s] = oldestFirst(agents);
    if (a === undefined || b === undefined || s === undefined) throw new Error('workers');
    agents.task[s] = TASK_SCOUT;
    const aphids = new AphidColonies([
      { plant: 0, count: 12, honeydewMg: 0, known: true, worldMs: null },
      { plant: 1, count: 12, honeydewMg: 0, known: true, worldMs: null },
    ]);
    const jobs = new JobBoard();
    jobs.post('tendAphids', 0, 2);
    const near = jobs.post('tendAphids', 1, 1);
    const world = { food: new SurfaceFood(), aphids };
    expect(tending.choose(agents, a, OUTSIDE, c, jobs, world, LATER)).toBe(CHOICE_JOB);
    expect(tending.chosen).toBe(near);
    // Aphids the colony does not know of yet are nobody's job.
    const unknown = new AphidColonies([
      { plant: 0, count: 12, honeydewMg: 0, known: false, worldMs: null },
      { plant: 1, count: 12, honeydewMg: 0, known: false, worldMs: null },
    ]);
    expect(
      tending.choose(agents, b, OUTSIDE, c, jobs, { food: world.food, aphids: unknown }, LATER),
    ).not.toBe(CHOICE_JOB);
  });
});
