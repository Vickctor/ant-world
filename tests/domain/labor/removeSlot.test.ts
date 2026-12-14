import { Locomotion } from '@domain/agents/Locomotion';
import { RouteFollower } from '@domain/agents/RouteFollower';
import type { Colony } from '@domain/colony/Colony';
import { StateHasher } from '@domain/core/StateHasher';
import {
  AGENT_STATES,
  AntAgents,
  CARRY_KINDS,
  CARRY_STRIDE,
  STEPS,
  TASKS,
} from '@domain/labor/AntAgents';
import { ColonyLabor, type SavedAgent } from '@domain/labor/ColonyLabor';
import { JobBoard } from '@domain/labor/JobBoard';
import { removeSlot } from '@domain/labor/removeSlot';
import { TripStats } from '@domain/labor/TripStats';
import { Occupancy } from '@domain/nav/Occupancy';
import { Pathfinder } from '@domain/nav/Pathfinder';
import { REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';
import { testColony } from '../../support/colonyFixtures';

/** Workers beside the queen: slots 0 … 5. */
const WORKERS = 5;

/** The colony's work on a flat garden, with as many slots as the colony has ants. */
function laborOf(colony: Colony) {
  const surface = new SurfaceNav(new SurfaceTerrain(20, 5, new Float32Array(441)), 5, [], 0);
  const occupancy = new Occupancy([surface.cellCount], 2);
  const agents = new AntAgents(colony);
  const moves = new Locomotion(agents.count, [surface], occupancy);
  const route = new RouteFollower(moves, new Pathfinder([surface], [], 4), 1, {
    occupancy,
    patienceMs: 1_500,
  });
  const labor = new ColonyLabor({
    agents,
    moves,
    route,
    jobs: new JobBoard(),
    trips: new TripStats(0.2),
  });
  return { surface, occupancy, labor };
}

/**
 * A colony at work where no two ants are alike: each slot stands on its own cell, walks to
 * another, has its own goal, task, timer and load.
 */
function busyColony() {
  const colony = testColony(1, 1, WORKERS);
  const made = laborOf(colony);
  const { agents, moves, route } = made.labor;
  /** Where slot `i` stands, and the cell it walks to. */
  const standsOn = (i: number) => made.surface.cellAt(-40 + 10 * i, -20 + 5 * i);
  const walksTo = (i: number) => made.surface.cellAt(-35 + 10 * i, -20 + 5 * i);
  for (let i = 0; i < agents.count; i++) {
    moves.place(i, REGION_SURFACE, standsOn(i), 0.7 * i);
    moves.speed[i] = 10 + i;
    route.setGoalNear(
      i,
      REGION_SURFACE,
      made.surface.cellAt(40 - 10 * i, 30),
      3 * i,
      -i,
      i / 2,
      90 + i,
    );
    // The last one stands still; the others are on their way.
    if (i < agents.count - 1) moves.setTarget(i, walksTo(i));
    route.generation[i] = 20 + i;
    agents.task[i] = (i + 1) % TASKS.length;
    agents.step[i] = (2 * i + 3) % STEPS.length;
    agents.state[i] = (i + 1) % AGENT_STATES.length;
    agents.timerMs[i] = 100 * i + 50;
    agents.job[i] = i % 2 === 0 ? -1 : 30 + i;
    agents.item[i] = i % 3 === 0 ? -1 : 60 + i;
    agents.carryKind[i] = (i % CARRY_KINDS.length) + 1;
    for (let k = 0; k < CARRY_STRIDE; k++) agents.carry[i * CARRY_STRIDE + k] = i + k / 10;
    agents.tripStart[i] = 1_000 * i;
    agents.patrolLeft[i] = i;
  }
  return { colony, ...made, standsOn, walksTo };
}

/** Everything slot-bound the save does not hold, by slot. */
function unsaved(labor: ColonyLabor): unknown[] {
  const { agents, route } = labor;
  return Array.from({ length: agents.count }, (_, i) => ({
    id: agents.ids[i],
    ant: agents.ants[i]?.id,
    caste: agents.caste(i),
    bornAt: agents.bornAt[i],
    generation: route.generation[i],
  }));
}

const hash = (labor: ColonyLabor) => new StateHasher().add(labor).digest();

describe('removeSlot', () => {
  it.each([0, 2, WORKERS])('frees slot %i, and the ants after it move down a slot', (gone) => {
    const { labor } = busyColony();
    const before = labor.save().ants;
    const beforeUnsaved = unsaved(labor);
    expect(new Set(before.map((ant) => JSON.stringify(ant))).size).toBe(WORKERS + 1);

    removeSlot(labor, gone);

    const without = <T>(list: readonly T[]) => list.filter((_, i) => i !== gone);
    expect(labor.agents.count).toBe(WORKERS);
    expect(labor.moves.count).toBe(WORKERS);
    expect(labor.route.count).toBe(WORKERS);
    // What each of the others was doing, and where, is untouched.
    expect(labor.save().ants).toEqual(without(before));
    expect(unsaved(labor)).toEqual(without(beforeUnsaved));
    expect(labor.agents.ants).toHaveLength(WORKERS);
  });

  it('keeps every other ant counted in its cell, and the freed ant in none', () => {
    const { labor, occupancy, standsOn, walksTo } = busyColony();
    const last = WORKERS;
    const counts = () =>
      Array.from({ length: WORKERS + 1 }, (_, i) => [
        occupancy.count(REGION_SURFACE, standsOn(i)),
        occupancy.count(REGION_SURFACE, walksTo(i)),
      ]);
    // A walking ant counts in the cell it walks to, the standing one where it stands.
    const before = counts();
    expect(before).toEqual([...new Array(WORKERS).fill([0, 1]), [1, 0]]);

    removeSlot(labor, 2);
    const after = before.map((pair, i) => (i === 2 ? [0, 0] : pair));
    expect(counts()).toEqual(after);

    // The slot left empty at the end counts nowhere, and can be given out again.
    expect(labor.moves.cell[last]).toBe(-1);
    expect(labor.moves.target[last]).toBe(-1);
    removeSlot(labor, last - 1);
    expect(counts()).toEqual(after.map((pair, i) => (i === last ? [0, 0] : pair)));
  });

  it('leaves the work as a game loaded afterwards would rebuild it', () => {
    const { colony, labor } = busyColony();
    const gone = labor.agents.ids[3] ?? 0;
    colony.population.remove(gone);
    removeSlot(labor, 3);

    // A loaded game makes its slots from the population, and puts the saved ants back.
    const loaded = laborOf(colony).labor;
    const restored = loaded.restore(labor.save(), () => {
      throw new Error('every ant is in the save');
    });
    expect(restored).toBe(WORKERS);
    expect(loaded.save()).toEqual(labor.save());
    expect(hash(loaded)).toBe(hash(labor));
    expect([...loaded.agents.ids]).toEqual([...labor.agents.ids.subarray(0, WORKERS)]);
  });

  it('frees slot after slot until nobody is left', () => {
    const { labor, occupancy, standsOn, walksTo } = busyColony();
    const ids = labor.save().ants.map((ant: SavedAgent) => ant.id);
    for (const slot of [1, 3, 0, 2, 0, 0]) {
      ids.splice(slot, 1);
      removeSlot(labor, slot);
      expect(labor.save().ants.map((ant) => ant.id)).toEqual(ids);
    }
    expect(labor.agents.count).toBe(0);
    for (let i = 0; i <= WORKERS; i++) {
      expect(occupancy.count(REGION_SURFACE, standsOn(i))).toBe(0);
      expect(occupancy.count(REGION_SURFACE, walksTo(i))).toBe(0);
    }
  });

  it('gives the freed slot to the next ant as a fresh one', () => {
    const { colony, labor } = busyColony();
    const first = labor.agents.ants[1];
    if (!first) throw new Error('an ant expected');
    removeSlot(labor, 1);
    const slot = labor.agents.adopt(first);
    expect(slot).toBe(WORKERS);
    expect(colony.population.byId(first.id)).toBe(first);
    expect([
      labor.agents.task[slot],
      labor.agents.step[slot],
      labor.agents.state[slot],
      labor.agents.job[slot],
      labor.agents.item[slot],
      labor.agents.carriedMg(slot),
    ]).toEqual([0, 0, 0, -1, -1, 0]);
  });

  it('refuses a slot that holds no ant', () => {
    const { labor } = busyColony();
    const before = hash(labor);
    for (const slot of [-1, WORKERS + 1, 99]) {
      expect(() => removeSlot(labor, slot)).toThrow(RangeError);
    }
    expect(hash(labor)).toBe(before);
    expect(labor.agents.count).toBe(WORKERS + 1);
  });
});
