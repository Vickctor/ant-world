import { BIRD_BALANCE } from '@content/balance/bird';
import { DIFFICULTIES } from '@content/balance/difficulty';
import { FOREST } from '@content/blueprints/forest';
import { BeakAim } from '@domain/bird/BeakAim';
import { BirdSystem } from '@domain/bird/BirdSystem';
import type { BirdAct } from '@domain/bird/BirdVisit';
import { BirdVisits } from '@domain/bird/BirdVisits';
import { BirdWatch } from '@domain/bird/BirdWatch';
import { bioMs, epochMs, MS_PER_DAY, MS_PER_MINUTE, simMs } from '@domain/core/units';
import { type DifficultyId, DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { SimState } from '@domain/sim/SimState';
import type { FoodItem } from '@domain/world/FoodItem';
import { FoodLeaver } from '@domain/world/FoodLeaver';
import { GardenGround } from '@domain/world/GardenGround';
import { SurfaceFood } from '@domain/world/SurfaceFood';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY0 = 20_000 * MS_PER_DAY;
const ground = new GardenGround(FOREST);
const { reachMm, sideRad } = BIRD_BALANCE.peck.after;

interface Options {
  readonly mode?: DifficultyId;
  /** Everyone is kept in, it is night, or a strong post stands guard. */
  readonly in?: boolean;
  readonly night?: boolean;
  readonly guarded?: boolean;
  readonly workers?: number;
}

function setup(options: Options = {}) {
  const difficulty = new DifficultyPolicy(DIFFICULTIES[options.mode ?? 'normal']);
  const colony = testColony(1, 1, options.workers ?? 200);
  const walker = colony.population.agents.find(({ caste }) => caste === 'worker');
  if (!walker) throw new Error('no worker');
  const spot = { x: 0, z: 0 };
  const guards = { strong: options.guarded ?? false, covers: () => options.guarded ?? false };
  const state = {
    ...createState(5),
    ...{ colony, birds: new BirdWatch(), food: new SurfaceFood([], null) },
    ...{ squads: { guards, isHurt: () => false, lose: () => {}, hurt: () => {} }, trails: null },
    day: { nightRest: options.night ?? false },
  } as unknown as SimState;
  const labor = {
    agents: { count: 1, ants: [walker], ids: [walker.id] },
    moves: {
      region: [0],
      position: (_: number, out: Float32Array) => out.set([spot.x, 0, spot.z]),
    },
  };
  const visits = new BirdVisits(
    5,
    { entrance: FOREST.entrance, obstacles: ground.obstacles },
    () => 40,
    BIRD_BALANCE,
  );
  const system = new BirdSystem({
    ...{ seed: 5, visits, difficulty, balance: BIRD_BALANCE },
    aim: new BeakAim(labor as never, BIRD_BALANCE.peck.after),
    shelter: {
      keepsIn: () => options.in ?? false,
      skyKeepsIn: () => options.in ?? false,
    } as never,
    leaver: new FoodLeaver({
      spawner: {
        leave: (kind, id, at, now) => ({ ...at, id, kind, goneAt: now + MS_PER_DAY }) as FoodItem,
      },
      planner: { slotsFor: () => 3 },
      shelter: { keepsIn: () => options.in ?? false },
      foodSlotMs: 600_000,
    }),
    awayStepMs: 5_000,
  });
  const events = new RecordingSink();
  /** Lives through `[from, to]` in steps of `stepMs`. */
  const live = (from: number, to: number, stepMs: number) => {
    for (let at = from; at <= to; at += stepMs) {
      state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: at });
      system.update({
        ...{ state, events, tick: 0, dtSim: simMs(stepMs), dtBio: bioMs(0) },
        ...{ simMs: simMs(0), bioMs: bioMs(0), wallMs: epochMs(at) },
      } as never);
    }
  };
  const told = (type: string) => events.events.filter((event) => event.type === type);
  return { state, system, visits, spot, live, told, walker };
}

describe('BirdSystem (MV-02)', () => {
  it('takes the same ants in an absence, however long its steps are', () => {
    const lost = [1, 5, 30].map((minutes) => {
      const run = setup();
      run.live(DAY0, DAY0 + 3 * MS_PER_DAY, minutes * MS_PER_MINUTE);
      return run.told('BirdStruck').map((event) => 'antId' in event && event.antId);
    });
    expect(lost[0]?.length).toBeGreaterThan(0);
    expect(lost[1]).toEqual(lost[0]);
    expect(lost[2]).toEqual(lost[0]);
  });

  it('takes none in an absence when nobody is out, or a strong post keeps watch', () => {
    for (const options of [{ in: true }, { night: true }, { guarded: true }]) {
      const run = setup(options);
      run.live(DAY0, DAY0 + 3 * MS_PER_DAY, 5 * MS_PER_MINUTE);
      expect(run.told('BirdStruck')).toEqual([]);
    }
  });

  it('spares a small colony, and does not frighten it with a warning (MV-06)', () => {
    const { minWorkers } = BIRD_BALANCE.hungry;
    for (const [workers, spared] of [
      [minWorkers - 1, true],
      [minWorkers, false],
    ] as const) {
      const run = setup({ workers });
      expect(run.state.colony?.workers).toBe(workers);
      expect(run.system.threatens(run.state)).toBe(!spared);
      run.live(DAY0, DAY0 + 6 * MS_PER_DAY, 5 * MS_PER_MINUTE);
      expect(run.told('BirdStruck').length === 0).toBe(spared);
    }
  });

  it('comes unannounced in the cold or the rain, and its leavings are no news', () => {
    for (const kept of [false, true]) {
      const run = setup({ in: kept });
      const news: unknown[] = [];
      (run.state as { labor: unknown }).labor = {
        jobs: { find: () => null, post: () => news.push(1) },
      };
      run.visits.call(DAY0, true);
      const visit = run.visits.near(DAY0 + 1);
      run.live(DAY0, DAY0 + 60_000 + (visit?.lengthMs ?? 0), 100);
      const called = (type: string) =>
        run.told(type).filter((event) => 'id' in event && event.id === visit?.id);
      expect(called('BirdComing')).toHaveLength(kept ? 0 : 1);
      expect(called('BirdLeft')).toHaveLength(kept ? 0 : 1);
      expect(run.told('FoodAppeared').length).toBeGreaterThan(0);
      expect(news.length > 0).toBe(!kept);
    }
  });

  it('warns before it lands, and picks up the ant its beak can reach, not one under guard', () => {
    for (const guarded of [false, true]) {
      const run = setup({ guarded });
      run.visits.call(DAY0 + 1_000, true);
      const visit = run.visits.near(DAY0 + 1_001);
      const k = visit?.acts.findIndex(({ deed }) => deed === 'peck') ?? -1;
      const act = visit?.acts[k] as BirdAct;
      if (!visit) throw new Error('it came');
      // Within reach, but not where the peck was going.
      const [far, turn] = [(reachMm[0] + reachMm[1]) / 2, act.yaw + sideRad * 0.8];
      run.spot.x = act.x + Math.sin(turn) * far;
      run.spot.z = act.z + Math.cos(turn) * far;
      const aim = run.system.aimAt(run.state, visit, k);
      const down = visit.arrivesAt + act.startMs + (act.endMs - act.startMs) * 0.2;
      run.live(DAY0, down - 100, 100);
      expect(run.told('BirdComing')).toHaveLength(1);
      expect(run.told('BirdStruck')).toHaveLength(0);
      run.live(down, down + 100, 100);
      expect(run.told('BirdStruck')).toHaveLength(guarded ? 0 : 1);
      const near = (mm: number) => expect.closeTo(mm, 3);
      const there = { x: near(run.spot.x), z: near(run.spot.z), ant: true };
      expect(aim).toEqual(guarded ? null : there);
      // The picture is a little behind the rules: it still sees what the peck had.
      expect(run.system.aimAt(run.state, visit, k)).toEqual(aim);
    }
  });
});
