import { ROAM_BALANCE } from '@content/balance/bigAnimals';
import { BirdWatch } from '@domain/bird/BirdWatch';
import { bioMs, epochMs, MS_PER_DAY, simMs } from '@domain/core/units';
import { RoamSystem } from '@domain/roam/RoamSystem';
import type { RoamVisit } from '@domain/roam/RoamVisit';
import type { SimState } from '@domain/sim/SimState';
import type { FoodKind } from '@domain/world/FoodItem';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';
import { createState, RecordingSink } from '../../support/testSimulation';

const DAY0 = 20_000 * MS_PER_DAY;
const AWAY_STEP_MS = 5_000;

/** A squirrel that runs to (200, 0), digs there for 5 s, and runs on. */
const VISIT: RoamVisit = {
  ...{ id: 12, kind: 'squirrel', arrivesAt: DAY0 + 10_000, lengthMs: 9_000, seed: 1 },
  acts: [
    { deed: 'go', startMs: 0, endMs: 2_000, x: 200, z: 0, fromX: 1_000, fromZ: 0 },
    { deed: 'search', startMs: 2_000, endMs: 7_000, x: 200, z: 0, fromX: 200, fromZ: 0 },
    { deed: 'go', startMs: 7_000, endMs: 9_000, x: 1_000, z: 0, fromX: 200, fromZ: 0 },
  ],
};

function setup(chance = 1) {
  const colony = testColony(1, 1, 100);
  const walker = colony.population.agents.find(({ caste }) => caste === 'worker');
  if (!walker) throw new Error('no worker');
  const spot = { x: 230, z: 0 };
  const labor = {
    agents: { count: 1, ants: [walker], ids: [walker.id], indexOf: () => 0 },
    moves: {
      region: [0],
      position: (_: number, out: Float32Array) => out.set([spot.x, 0, spot.z]),
    },
  };
  const hurt = new Map<number, number>();
  const squads = {
    ...{ list: [], guards: null, isHurt: (id: number) => hurt.has(id), has: () => false },
    hurt: (id: number, until: number) => hurt.set(id, until),
  };
  const birds = new BirdWatch();
  const state = {
    ...{ ...createState(5), colony, labor, squads, birds },
    time: { phase: 'established' },
  } as unknown as SimState;
  const left: { kind: FoodKind; x: number; at: number }[] = [];
  const own = ROAM_BALANCE.squirrel;
  const balance = { ...ROAM_BALANCE, squirrel: { ...own, leaves: { ...own.leaves, chance } } };
  const system = new RoamSystem({
    ...{ seed: 5, balance, awayStepMs: AWAY_STEP_MS },
    visits: {
      at: () => null,
      during: (from, to, each) => {
        if (VISIT.arrivesAt <= to && VISIT.arrivesAt + VISIT.lengthMs > from) each(VISIT);
      },
    },
    leaver: { leave: (_, kind, { x }, at) => void left.push({ kind, x, at }) },
  });
  const events = new RecordingSink();
  const live = (stepMs: number) => {
    for (let now = DAY0; now <= DAY0 + 30_000; now += stepMs) {
      state.clock.restore({ tick: 1, simMs: 0, bioMs: 0, wallMs: 0, worldMs: now });
      system.update({
        ...{ state, events, tick: 0, dtSim: simMs(stepMs), dtBio: bioMs(0) },
        ...{ simMs: simMs(0), bioMs: bioMs(0), wallMs: epochMs(now) },
      } as never);
      birds.seenTo = now;
    }
  };
  return { live, left, hurt, events, spot, walker };
}

describe('RoamSystem (MV-05)', () => {
  it('tells of its coming, frightens those at its feet home, and leaves an acorn', () => {
    const { live, left, hurt, events, walker } = setup();
    live(100);
    expect(events.events).toEqual([{ type: 'RoamerCame', id: 12, kind: 'squirrel' }]);
    expect([...hurt.keys()]).toEqual([walker.id]);
    expect(left).toEqual([{ kind: 'acorn', x: 200, at: VISIT.arrivesAt + 7_000 }]);
  });

  it('leaves those farther off in peace', () => {
    const { live, hurt, spot } = setup();
    spot.z = 400;
    live(100);
    expect(hurt.size).toBe(0);
  });

  it('leaves the same in an absence, without a word or a fright', () => {
    const { live, left, hurt, events } = setup();
    live(30_000);
    expect(left).toHaveLength(1);
    expect(left[0]?.at).toBe(VISIT.arrivesAt + 7_000);
    expect(events.events).toEqual([]);
    expect(hurt.size).toBe(0);
  });

  it('does not always drop something', () => {
    const { live, left } = setup(0);
    live(100);
    expect(left).toEqual([]);
  });
});
