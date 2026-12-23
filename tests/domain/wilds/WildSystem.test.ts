import { DIFFICULTIES } from '@content/balance/difficulty';
import { WILD_BALANCE } from '@content/balance/wilds';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_HOUR, MS_PER_MINUTE, simMs } from '@domain/core/units';
import { type DifficultyId, DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import { JobBoard } from '@domain/labor/JobBoard';
import type { SimState } from '@domain/sim/SimState';
import type { Season } from '@domain/time/Season';
import { WILD_SITES } from '@domain/wilds/passages';
import { WildSystem } from '@domain/wilds/WildSystem';
import { WILD_UPGRADES, type WildId, type WildSite, Wilds } from '@domain/wilds/Wilds';
import type { FoodItem } from '@domain/world/FoodItem';
import { MarkRegistry } from '@domain/world/MarkRegistry';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY0 = 20_000;
function siteOf(id: WildId): WildSite {
  const site = WILD_SITES.find((place) => place.id === id);
  if (!site) throw new Error(`no ${id}`);
  return site;
}
const LOG = siteOf('rottenLog');

interface Options {
  readonly season?: Season;
  readonly mode?: DifficultyId;
  readonly at?: WildId;
  readonly airC?: number;
  readonly spoiled?: boolean;
}

function setup(options: Options = {}) {
  const {
    season = 'summer',
    mode = 'normal',
    at = 'rottenLog',
    airC = 20,
    spoiled = false,
  } = options;
  const difficulty = new DifficultyPolicy(DIFFICULTIES[mode]);
  const colony = testColony(1, 1, 100);
  const walker = colony.population.agents.find(({ caste }) => caste === 'worker');
  if (!walker) throw new Error('no worker');
  const spot = { x: 0, z: 0 };
  const jobs = new JobBoard();
  const labor = {
    jobs,
    agents: { count: 1, ants: [walker], ids: [walker.id], indexOf: () => 0 },
    moves: {
      region: [0],
      position: (_: number, out: Float32Array) => out.set([spot.x, 0, spot.z]),
    },
  };
  const hurt: number[] = [];
  const list: object[] = [];
  const squads = {
    ...{ list, guards: null, lose: () => {}, hurt: (id: number) => hurt.push(id) },
    ...{ has: () => false, isHurt: () => false },
  };
  const explored = { yes: false };
  const seen: number[] = [];
  const sight = {
    squareAt: () => 0,
    explored: () => explored.yes,
    seeFood: (id: number) => seen.push(id),
  };
  const wilds = new Wilds();
  const food = new SurfaceFood([], null);
  const marks = new MarkRegistry(null, WILD_SITES);
  const temporary = { seal: { keepsIn: false } };
  const state = {
    ...{ ...createState(5), wilds, food, marks, colony, labor, squads, sight, temporary },
  } as unknown as SimState;
  const system = new WildSystem({
    ...{ seed: 5, sites: [siteOf(at)], difficulty, balance: WILD_BALANCE },
    days: {
      dayOf: (ms) => Math.floor(ms / MS_PER_DAY),
      minuteOfDay: (ms) => (ms % MS_PER_DAY) / MS_PER_MINUTE,
    },
    climate: { seasonAt: () => season, airAt: () => airC },
    spawner: {
      isFree: () => true,
      leave: (kind, id, at, now) =>
        ({ ...at, id, kind, spoiled, appearedAt: now, goneAt: now + 16 * MS_PER_HOUR }) as FoodItem,
    },
    planner: { slotsFor: () => 3 },
    ...{ foodSlotMs: 600_000, shelter: { keepsIn: () => false } as never, awayStepMs: 5_000 },
  });
  const sink = new RecordingSink();
  let now = DAY0 * MS_PER_DAY;
  const run = (minutes: number, dt = 1_000) => {
    for (let t = 0; t < minutes * MS_PER_MINUTE; t += dt) {
      now += dt;
      state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: now });
      system.update({
        ...{ state, events: sink, tick: 1, simMs: simMs(0), bioMs: bioMs(0) },
        ...{ wallMs: epochMs(0), dtSim: simMs(dt), dtBio: bioMs(0) },
      });
    }
  };
  const open = () => {
    explored.yes = true;
    colony.projects.start(WILD_UPGRADES[at]);
    colony.projects.advance(1);
    run(0.1);
  };
  const told = (type: string) => sink.events.filter((event) => event.type === type);
  return {
    temporary,
    jobs,
    wilds,
    food,
    marks,
    colony,
    spot,
    hurt,
    list,
    explored,
    seen,
    run,
    open,
    told,
  };
}

describe('WildSystem', () => {
  it('finds a passage once an ant walked there, and opens it with its upgrade', () => {
    const { wilds, explored, open, run, told } = setup();
    run(5);
    expect(wilds.known).toBe(false);
    explored.yes = true;
    run(1);
    expect(told('WildFound')).toEqual([{ type: 'WildFound', place: 'rottenLog' }]);
    expect(wilds.isOpen('rottenLog')).toBe(false);
    open();
    expect(told('WildOpened')).toHaveLength(1);
  });

  it('brings its own food into its circle, known at once, first at the opening', () => {
    const { food, jobs, seen, open, run } = setup();
    open();
    expect(jobs.find('haul', food.items[0]?.id ?? 0)).not.toBeNull();
    expect(food.items.map(({ kind }) => kind)).toEqual(['woodGrubs']);
    run(3 * 24 * 60, MS_PER_MINUTE);
    expect(food.items.length).toBeGreaterThan(4);
    expect(food.items.length).toBeLessThan(25);
    expect(seen).toHaveLength(food.items.length);
    for (const { x, z } of food.items) {
      expect(Math.hypot(x - LOG.x, z - LOG.z)).toBeLessThan(LOG.radiusMm);
    }
  });

  it('brings the same food in a long step as in short ones', () => {
    const grown = (dt: number) => {
      const { food, open, run } = setup();
      open();
      run(12 * 60, dt);
      return food.items.map(({ id, x, z }) => [id, x, z]);
    };
    expect(grown(4 * MS_PER_HOUR)).toEqual(grown(MS_PER_MINUTE));
  });

  it('has a centipede that takes a gatherer now and then, at most four a day', () => {
    const { colony, spot, open, run, told } = setup();
    open();
    const before = colony.workers;
    Object.assign(spot, { x: LOG.x, z: LOG.z });
    run(29);
    expect(told('WildStruck')).toHaveLength(0);
    run(2);
    expect(colony.workers).toBe(before - 1);
    run(20 * 60, 5_000);
    expect(told('WildStruck')).toHaveLength(4);
  });

  it('is safe with a guard, outside its circle, and in winter', () => {
    const struck = (options: Parameters<typeof setup>[0], out: number, guards: number) => {
      const { spot, list, open, run, told } = setup(options);
      open();
      Object.assign(spot, { x: LOG.x + out, z: LOG.z });
      const order = { x: LOG.x, z: LOG.z, prey: null, item: null };
      if (guards > 0) list.push({ order, size: guards, ants: Array.from({ length: guards }) });
      run(120);
      return told('WildStruck').length;
    };
    expect(struck({}, 0, 0)).toBeGreaterThan(0);
    expect(struck({}, 0, 6)).toBe(0);
    expect(struck({}, 0, 3)).toBeGreaterThan(0);
    expect(struck({}, LOG.radiusMm + 5, 0)).toBe(0);
    expect(struck({ season: 'winter' }, 0, 0)).toBe(0);
  });

  it('burns gatherers on the slope at a warm midday, guarded or not', () => {
    const slope = siteOf('sandSlope');
    const { food, spot, list, open, run, told } = setup({ at: 'sandSlope', airC: 26 });
    open();
    expect(food.items[0]?.kind).toBe('nectar');
    Object.assign(spot, { x: slope.x, z: slope.z });
    const order = { x: slope.x, z: slope.z, prey: null, item: null };
    list.push({ order, size: 9, ants: Array.from({ length: 9 }) });
    run(10.9 * 60);
    expect(told('WildStruck')).toHaveLength(0);
    run(30);
    expect(told('WildStruck').length).toBeGreaterThan(0);
  });

  it('only frightens where nobody dies', () => {
    const { colony, spot, hurt, open, run } = setup({ mode: 'kid' });
    open();
    const before = colony.workers;
    Object.assign(spot, { x: LOG.x, z: LOG.z });
    run(31);
    expect(hurt).toHaveLength(1);
    expect(colony.workers).toBe(before);
  });

  it('costs an absence two ants at most, none where a mark keeps them away', () => {
    const lost = (marked: boolean) => {
      const { colony, marks, open, run } = setup();
      open();
      const before = colony.workers;
      if (marked) marks.add('avoid', LOG.x, LOG.z, 30);
      run(6 * 24 * 60, MS_PER_MINUTE);
      return before - colony.workers;
    };
    expect(lost(false)).toBe(WILD_BALANCE.awayMost);
    expect(lost(true)).toBe(0);
  });

  it('costs an absence nothing with the nest sealed, or with only spoiled food there', () => {
    const lost = (sealed: boolean, spoiled: boolean) => {
      const { colony, temporary, open, run } = setup({ spoiled });
      open();
      temporary.seal.keepsIn = sealed;
      const before = colony.workers;
      run(24 * 60, MS_PER_MINUTE);
      return before - colony.workers;
    };
    expect(lost(false, false)).toBeGreaterThan(0);
    expect(lost(true, false)).toBe(0);
    expect(lost(false, true)).toBe(0);
  });

  it('is closed as a whole by a mark in it, and its food is fetched again without', () => {
    const { food, jobs, marks, open, run } = setup();
    open();
    const { id = 0, x = 0, z = 0 } = food.items[0] ?? {};
    const mark = marks.add('avoid', LOG.x, LOG.z, 15);
    expect(marks.covers('avoid', x, z)).toBe(true);
    // As the planner does with a marked place's job.
    jobs.cancel(jobs.find('haul', id)?.id ?? 0);
    run(1);
    expect(jobs.find('haul', id)).toBeNull();
    marks.remove(mark.id);
    run(1);
    expect(jobs.find('haul', id)).not.toBeNull();
  });
});
