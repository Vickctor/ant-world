import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { LASIUS_NIGER } from '@content/species/lasiusNiger';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import { Colony } from '@domain/colony/Colony';
import { NeedsEvaluator, type NeedsScale } from '@domain/colony/NeedsEvaluator';
import { Population } from '@domain/colony/Population';
import { Stores } from '@domain/colony/Stores';
import { MS_PER_DAY } from '@domain/core/units';
import { AntAgents, TASK_CLEAN, TASK_HAUL, TASK_SCOUT, TASK_TEND } from '@domain/labor/AntAgents';
import { JobBoard } from '@domain/labor/JobBoard';
import {
  CHOICE_JOB,
  CHOICE_NEST,
  CHOICE_NURSE,
  CHOICE_SCOUT,
  LaborAllocator,
} from '@domain/labor/LaborAllocator';
import { type ShareTable, WorkShares } from '@domain/labor/WorkShares';
import { AphidColonies } from '@domain/world/AphidColony';
import { FoodItem, type FoodKind } from '@domain/world/FoodItem';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { SPECIES } from '../../support/ruleFixtures';

const SCALE: NeedsScale = {
  fullBioDays: 40,
  lowBelow: 35,
  criticalBelow: 15,
  humidity: { dry: 0.15, moist: 0.35 },
  cleanliness: { dirtyMgPerAnt: 0.4 },
};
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

/** The starting colony with `sugarDays`, `proteinDays` and `waterDays` of its use in store (40 is full). */
function colony(sugarDays = 40, proteinDays = sugarDays, waterDays = 40): Colony {
  const { population } = testColony();
  return new Colony(
    population,
    new Stores({
      sugar: SPECIES.colonyNeed(population, 'sugar') * sugarDays,
      protein: SPECIES.colonyNeed(population, 'protein') * proteinDays,
      water: SPECIES.colonyNeed(population, 'water') * waterDays,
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
    waterMg: k.waterMg,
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
    // At night a share of them (M1-12), but always one.
    expect(allocator.outsideCap(colony(40, 0), jobs, 0.5)).toBe(3);
    expect(allocator.outsideCap(colony(40, 0), jobs, 0.01)).toBe(1);
  });

  it('sends half of the workers out on a decision note’s rally, the night share still kept (M2-06b)', () => {
    const jobs = new JobBoard();
    expect(allocator.outsideCap(colony(), jobs, 1, true)).toBe(6);
    expect(allocator.outsideCap(colony(), jobs, 0.5, true)).toBe(3);
  });

  it('calls the youngest of those outside home at night when no shares split the work', () => {
    const agents = new AntAgents(colony());
    const order = oldestFirst(agents);
    const jobs = new JobBoard();
    const world = { food: new SurfaceFood(), aphids: null };
    const young = order[2] ?? 0;
    expect(allocator.keeps(agents, young, 'forage', colony(), jobs, world)).toBe(true);
    const night = { ...world, outsideShare: 0.5 };
    // Three by day, two at night: the third oldest stays in.
    expect(allocator.keeps(agents, young, 'forage', colony(), jobs, night)).toBe(false);
    expect(allocator.keeps(agents, order[0] ?? 0, 'forage', colony(), jobs, night)).toBe(true);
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
    // Three others scout already (one younger, out from before): the cap is reached by
    // number, not by age. The ant that asks is never counted.
    for (const i of oldestFirst(agents).slice(1, 4)) agents.task[i] = TASK_SCOUT;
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

  describe('with the player’s directives (M1-08)', () => {
    const plants = [{ x: 60, z: 0 }];
    const directed = new LaborAllocator(
      SPECIES,
      new NeedsEvaluator(SPECIES, SCALE),
      LABOR_BALANCE,
      ENTRANCE,
      plants,
    );
    const knownAphids = () =>
      new AphidColonies([{ plant: 0, count: 20, honeydewMg: 0, known: true, worldMs: null }]);

    /** Food (a large haul job) and known aphids (a tend job), the oldest already scouting. */
    function setup(shares: ShareTable) {
      // Empty stores: half the workers go out, six of the twelve.
      const c = colony(0);
      const agents = new AntAgents(c);
      const order = oldestFirst(agents);
      const scout = order[0];
      if (scout === undefined) throw new Error('workers');
      agents.task[scout] = TASK_SCOUT;
      const food = new SurfaceFood();
      food.add(piece(10, 'apple', 50));
      const jobs = new JobBoard();
      const haul = jobs.post('haul', 10, 9);
      const tend = jobs.post('tendAphids', 0, 9);
      const world = {
        food,
        aphids: knownAphids(),
        shares: new WorkShares(shares),
        marks: new MarkRegistry(null),
      };
      return { c, agents, order, jobs, haul, tend, world };
    }

    /** Lets the oldest after the scout decide one by one; counts what they take up. */
    function fill(s: ReturnType<typeof setup>) {
      let haul = 0;
      let tend = 0;
      for (const i of s.order.slice(1)) {
        const choice = directed.choose(s.agents, i, OUTSIDE, s.c, s.jobs, s.world, LATER);
        if (choice !== CHOICE_JOB) continue;
        const job = directed.chosen;
        if (job?.kind === 'haul') {
          s.agents.task[i] = TASK_HAUL;
          haul++;
        } else {
          s.agents.task[i] = TASK_TEND;
          tend++;
        }
      }
      return { haul, tend };
    }

    it('fills each work up to its share of the workers outside', () => {
      const known = setup({ forage: 50, tend: 50, clean: 0 });
      expect(directed.outsideCap(known.c, known.jobs)).toBe(6);
      // The scout and five others go out; each work takes at most its share of the six.
      const even = fill(setup({ forage: 50, tend: 50, clean: 0 }));
      expect(even.haul + even.tend).toBe(5);
      expect(Math.max(even.haul, even.tend)).toBe(3);
      const forage = fill(setup({ forage: 80, tend: 20, clean: 0 }));
      expect(forage.haul + forage.tend).toBe(5);
      expect(forage.tend).toBeLessThanOrEqual(1);
      // A work at 0% is not done at all, however much of it there is.
      expect(fill(setup({ forage: 100, tend: 0, clean: 0 }))).toEqual({ haul: 5, tend: 0 });
      expect(fill(setup({ forage: 0, tend: 100, clean: 0 }))).toEqual({ haul: 0, tend: 5 });
    });

    it('lets an ant home from a trip go again only while its share has room', () => {
      const s = setup({ forage: 50, tend: 50, clean: 0 });
      fill(s);
      const hauler = s.order.find((i) => s.agents.task[i] === TASK_HAUL);
      if (hauler === undefined) throw new Error('a hauler');
      // Three haul: without it two, below the three its share allows.
      expect(directed.keeps(s.agents, hauler, 'forage', s.c, s.jobs, s.world)).toBe(true);
      s.world.shares.set({ forage: 20, tend: 80, clean: 0 });
      expect(directed.keeps(s.agents, hauler, 'forage', s.c, s.jobs, s.world)).toBe(false);
      s.world.shares.set({ forage: 0, tend: 100, clean: 0 });
      expect(directed.keeps(s.agents, hauler, 'forage', s.c, s.jobs, s.world)).toBe(false);
      // Without directives (the measurement scene) it always may.
      const free = { food: s.world.food, aphids: s.world.aphids };
      expect(directed.keeps(s.agents, hauler, 'forage', s.c, s.jobs, free)).toBe(true);
    });

    it('scouts with every ant it has while its shares allow no posted job', () => {
      const s = setup({ forage: 0, tend: 100, clean: 0 });
      s.jobs.cancel(s.tend.id);
      // Only a haul job is posted, and hauling is at 0%: there is no work, so all scout.
      expect(directed.scoutsWanted(6, s.jobs, s.world.shares)).toBe(6);
      expect(directed.scoutsWanted(6, s.jobs, null)).toBe(3);
    });

    it('takes no job inside an avoid mark', () => {
      const s = setup({ forage: 100, tend: 0, clean: 0 });
      s.world.marks.add('avoid', 50, 0, 20);
      const [, a] = s.order;
      if (a === undefined) throw new Error('workers');
      expect(directed.choose(s.agents, a, OUTSIDE, s.c, s.jobs, s.world, LATER)).not.toBe(
        CHOICE_JOB,
      );
      expect(s.haul.taken).toBe(0);
      // The aphids' plant (60, 0) in one: nobody tends them either.
      s.world.shares.set({ forage: 0, tend: 100, clean: 0 });
      expect(directed.choose(s.agents, a, OUTSIDE, s.c, s.jobs, s.world, LATER)).not.toBe(
        CHOICE_JOB,
      );
      expect(s.tend.taken).toBe(0);
    });

    it('puts a gather mark’s job first, even farther away', () => {
      const s = setup({ forage: 100, tend: 0, clean: 0 });
      s.world.food.add(piece(11, 'apple', 150));
      const far = s.jobs.post('haul', 11, 3);
      const [, a, b] = s.order;
      if (a === undefined || b === undefined) throw new Error('workers');
      expect(directed.choose(s.agents, a, OUTSIDE, s.c, s.jobs, s.world, LATER)).toBe(CHOICE_JOB);
      expect(directed.chosen).toBe(s.haul);
      s.world.marks.add('gather', 150, 0, 30);
      expect(directed.choose(s.agents, b, OUTSIDE, s.c, s.jobs, s.world, LATER)).toBe(CHOICE_JOB);
      expect(directed.chosen).toBe(far);
    });

    it('sends nobody out, and lets nobody go again, while the rain keeps them in', () => {
      const s = setup({ forage: 50, tend: 50, clean: 0 });
      const rain = { ...s.world, sheltering: true };
      for (const i of s.order) {
        // Inside, the youngest still nurse (M2-02).
        expect([CHOICE_NEST, CHOICE_NURSE]).toContain(
          directed.choose(s.agents, i, OUTSIDE, s.c, s.jobs, rain, LATER),
        );
      }
      expect(directed.keeps(s.agents, s.order[1] ?? 0, 'forage', s.c, s.jobs, rain)).toBe(false);
      // When it stops they go again.
      expect(fill(s).haul + fill(s).tend).toBeGreaterThan(0);
    });

    it('sends half as many out at night, and calls the rest home after their trip (M1-12)', () => {
      const s = setup({ forage: 50, tend: 50, clean: 0 });
      expect(directed.outsideCap(s.c, s.jobs, 0.5)).toBe(3);
      const night = { ...s.world, outsideShare: 0.5 };
      let out = 0;
      for (const i of s.order) {
        const choice = directed.choose(s.agents, i, OUTSIDE, s.c, s.jobs, night, LATER);
        if (choice === CHOICE_NEST || choice === CHOICE_NURSE) continue;
        out++;
        s.agents.task[i] = directed.chosen?.kind === 'tendAphids' ? TASK_TEND : TASK_HAUL;
      }
      // The scout and two others; by day, six.
      expect(out).toBe(3);
      // A forager home from a trip whose place the night took goes no more.
      const day = setup({ forage: 50, tend: 50, clean: 0 });
      fill(day);
      const haulers = day.order.filter((i) => day.agents.task[i] === TASK_HAUL);
      const last = haulers.at(-1) ?? 0;
      expect(directed.keeps(day.agents, last, 'forage', day.c, day.jobs, day.world)).toBe(true);
      const dark = { ...day.world, outsideShare: 0.5 };
      expect(directed.keeps(day.agents, last, 'forage', day.c, day.jobs, dark)).toBe(false);
    });

    it('splits the workers out but the scout, and keeps a share with nothing to do (M1-10)', () => {
      // Six out, one of them scouting: five to split, 2 + 2 + 1. No waste, so no cleaning
      // job: its place stays unused (ADR-0026), and the fifth scouts.
      const s = setup({ forage: 40, tend: 40, clean: 20 });
      expect(fill(s)).toEqual({ haul: 2, tend: 2 });
      const fifth = s.order
        .slice(1, 6)
        .find((i) => s.agents.task[i] !== TASK_HAUL && s.agents.task[i] !== TASK_TEND);
      if (fifth === undefined) throw new Error('a fifth worker without a job');
      // Waste in the nest: the next one to decide takes cleaning's place.
      const clean = s.jobs.post('cleanNest', 0, 2);
      const withMidden = new LaborAllocator(
        SPECIES,
        new NeedsEvaluator(SPECIES, SCALE),
        LABOR_BALANCE,
        ENTRANCE,
        plants,
        { x: 92, z: 70 },
      );
      expect(withMidden.choose(s.agents, fifth, OUTSIDE, s.c, s.jobs, s.world, LATER)).toBe(
        CHOICE_JOB,
      );
      expect(withMidden.chosen).toBe(clean);
    });
  });

  describe('cleaning the nest (M1-10)', () => {
    const MIDDEN = { x: 92, z: 70 };
    const cleaning = new LaborAllocator(
      SPECIES,
      new NeedsEvaluator(SPECIES, SCALE),
      LABOR_BALANCE,
      ENTRANCE,
      [],
      MIDDEN,
    );

    /** Full stores, `wasteMg` in the nest, its cleaning job posted, the oldest scouting. */
    function setup(wasteMg: number, shares = { forage: 40, tend: 40, clean: 20 }) {
      const c = colony();
      c.waste.add(wasteMg);
      const agents = new AntAgents(c);
      const order = oldestFirst(agents);
      const scout = order[0];
      if (scout === undefined) throw new Error('workers');
      agents.task[scout] = TASK_SCOUT;
      const jobs = new JobBoard();
      const job = jobs.post('cleanNest', 0, 3);
      const world = {
        food: new SurfaceFood(),
        aphids: null,
        shares: new WorkShares(shares),
        marks: new MarkRegistry(null),
      };
      return { c, agents, order, jobs, job, world };
    }

    it('sends more workers out the dirtier the nest', () => {
      // Thirteen ants: the meter is empty at 0.4 mg each.
      const dirty = SCALE.cleanliness.dirtyMgPerAnt * 13;
      expect(cleaning.dirtiness(setup(dirty / 2).c)).toBeCloseTo(0.5, 9);
      expect(cleaning.outsideCap(setup(0).c, setup(0).jobs)).toBe(4);
      expect(cleaning.outsideCap(setup(dirty).c, setup(dirty).jobs)).toBe(6);
    });

    it('sends a worker to clean while its share has room, none at 0%', () => {
      const s = setup(2);
      const [, a, b] = s.order;
      if (a === undefined || b === undefined) throw new Error('workers');
      expect(cleaning.choose(s.agents, a, OUTSIDE, s.c, s.jobs, s.world, LATER)).toBe(CHOICE_JOB);
      expect(cleaning.chosen).toBe(s.job);
      s.agents.task[a] = TASK_CLEAN;
      // Four out, three of them for the works: cleaning's fifth is one ant, already taken.
      expect(cleaning.outsideCap(s.c, s.jobs)).toBe(4);
      expect(cleaning.choose(s.agents, b, OUTSIDE, s.c, s.jobs, s.world, LATER)).not.toBe(
        CHOICE_JOB,
      );
      // All of it cleaning: the next one goes too.
      s.world.shares.set({ forage: 0, tend: 0, clean: 100 });
      expect(cleaning.choose(s.agents, b, OUTSIDE, s.c, s.jobs, s.world, LATER)).toBe(CHOICE_JOB);
      const off = setup(2, { forage: 50, tend: 50, clean: 0 });
      const [, c] = off.order;
      if (c === undefined) throw new Error('workers');
      expect(cleaning.choose(off.agents, c, OUTSIDE, off.c, off.jobs, off.world, LATER)).not.toBe(
        CHOICE_JOB,
      );
      expect(off.job.taken).toBe(0);
    });

    it('does not clean onto a midden marked to be avoided', () => {
      const s = setup(2);
      s.world.marks.add('avoid', MIDDEN.x, MIDDEN.z, 20);
      const [, a] = s.order;
      if (a === undefined) throw new Error('workers');
      expect(cleaning.choose(s.agents, a, OUTSIDE, s.c, s.jobs, s.world, LATER)).not.toBe(
        CHOICE_JOB,
      );
    });
  });

  it('wants rain drops more the emptier the water store', () => {
    const drop = piece(3, 'water', 40);
    expect(allocator.demand(colony(40, 40, 40), drop)).toBeCloseTo(1);
    expect(allocator.demand(colony(40, 40, 0), drop)).toBeCloseTo(2);
  });

  describe('nursing (M2-02)', () => {
    /** At the start: the workers are 4 to 60 days old, the youngest keenest on nursing. */
    const NOW = 0;
    const NURSE = LABOR_BALANCE.nurse;

    /** The workers' indices, youngest first (ties: the lower id). */
    function youngestFirst(agents: AntAgents): number[] {
      const workers: number[] = [];
      for (let i = 0; i < agents.count; i++) if (agents.caste(i) === 'worker') workers.push(i);
      return workers.sort(
        (a, b) =>
          (agents.bornAt[b] ?? 0) - (agents.bornAt[a] ?? 0) ||
          (agents.ids[a] ?? 0) - (agents.ids[b] ?? 0),
      );
    }

    it('wants a nurse for every few larvae, eggs and pupae counting less, and the queen’s', () => {
      const c = colony();
      expect(allocator.nursesWanted(c)).toBe(NURSE.queenNurses);
      c.brood.add(STAGE_LARVA, 24, NOW, 1);
      expect(allocator.nursesWanted(c)).toBe(24 / NURSE.larvaePerNurse + NURSE.queenNurses);
      // A clutch of eggs is less work than a larva each; one more nurse for the rest.
      c.brood.add(STAGE_EGG, 10, NOW, 1);
      c.brood.add(STAGE_PUPA, 5, NOW, 1);
      const load = 24 + 10 * NURSE.eggCare + 5 * NURSE.pupaCare;
      expect(allocator.nursesWanted(c)).toBe(
        Math.ceil(load / NURSE.larvaePerNurse) + NURSE.queenNurses,
      );
      // Without a queen, only the young want nurses.
      const { population } = testColony();
      const workers = new Population(population.nextId);
      for (const ant of population.agents) if (ant.caste === 'worker') workers.add(ant);
      const orphans = new Colony(workers);
      expect(orphans.queen).toBeNull();
      expect(allocator.nursesWanted(orphans)).toBe(0);
    });

    it('makes the youngest workers nurses, as many as wanted, and sends the oldest out', () => {
      const c = colony();
      // Three larvae: one nurse for them, two for the queen.
      c.brood.add(STAGE_LARVA, 3, NOW, 1);
      const agents = new AntAgents(c);
      const jobs = new JobBoard();
      const world = { food: new SurfaceFood(), aphids: null, bioMs: NOW };
      const young = youngestFirst(agents);
      const choices = young.map((i) => allocator.choose(agents, i, OUTSIDE, c, jobs, world, NOW));
      expect(choices.slice(0, 3)).toEqual([CHOICE_NURSE, CHOICE_NURSE, CHOICE_NURSE]);
      expect(choices.slice(3).includes(CHOICE_NURSE)).toBe(false);
      // The oldest three go out (a quarter of twelve), the others wait inside.
      expect(choices.slice(-3).every((choice) => choice !== CHOICE_NEST)).toBe(true);
      expect(choices.slice(3, -3).every((choice) => choice === CHOICE_NEST)).toBe(true);
      for (const i of young) {
        expect(allocator.nurses(agents, i, c, jobs, world)).toBe(young.slice(0, 3).includes(i));
      }
    });

    it('keeps the nurses at work in the rain, when the foragers stay in', () => {
      const c = colony();
      c.brood.add(STAGE_LARVA, 3, NOW, 1);
      const agents = new AntAgents(c);
      const jobs = new JobBoard();
      const world = { food: new SurfaceFood(), aphids: null, bioMs: NOW, sheltering: true };
      const young = youngestFirst(agents);
      const choices = young.map((i) => allocator.choose(agents, i, OUTSIDE, c, jobs, world, NOW));
      expect(choices.slice(0, 3)).toEqual([CHOICE_NURSE, CHOICE_NURSE, CHOICE_NURSE]);
      expect(choices.slice(3).every((choice) => choice === CHOICE_NEST)).toBe(true);
    });

    it('keeps the workers of nursing age awake through the day’s rest, never the queen', () => {
      const agents = new AntAgents(colony());
      // Half keen on nursing (LABOR_BALANCE.nurse.awakeFrom) at the nurse curve's middle.
      const { midDays } = LASIUS_NIGER.workAffinity.nurse;
      for (let i = 0; i < agents.count; i++) {
        const age = (NOW - (agents.bornAt[i] ?? 0)) / MS_PER_DAY;
        const worker = agents.caste(i) === 'worker';
        expect(allocator.keepsAwake(agents, i, NOW)).toBe(worker && age <= midDays);
      }
      // Two months on, every starting worker is of foraging age.
      for (let i = 0; i < agents.count; i++) {
        expect(allocator.keepsAwake(agents, i, NOW + 60 * MS_PER_DAY)).toBe(false);
      }
    });

    it('ranks by the species’ curves: a nurse turns forager as she ages', () => {
      const c = colony();
      c.brood.add(STAGE_LARVA, 3, NOW, 1);
      const agents = new AntAgents(c);
      const [youngest] = youngestFirst(agents);
      if (youngest === undefined) throw new Error('workers expected');
      const age = (NOW - (agents.bornAt[youngest] ?? 0)) / MS_PER_DAY;
      expect(SPECIES.workAffinity('nurse', age, 'worker')).toBeGreaterThan(
        SPECIES.workAffinity('forage', age, 'worker'),
      );
      expect(SPECIES.workAffinity('nurse', 90, 'worker')).toBeLessThan(
        SPECIES.workAffinity('forage', 90, 'worker'),
      );
    });
  });
});
