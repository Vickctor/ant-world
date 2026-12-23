import { APHID_BALANCE } from '@content/balance/aphids';
import { PREY_BALANCE } from '@content/balance/prey';
import { bioMs, epochMs, MS_PER_HOUR, simMs } from '@domain/core/units';
import { Pathfinder } from '@domain/nav/Pathfinder';
import { AphidHunt } from '@domain/prey/AphidHunt';
import { PreyHerd } from '@domain/prey/PreyHerd';
import type { SimState } from '@domain/sim/SimState';
import { AphidColonies } from '@domain/world/AphidColony';
import { AphidSystem, NO_TENDING } from '@domain/world/AphidSystem';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';
import { createState, RecordingSink } from '../../support/testSimulation';

const T0 = 500_000 * MS_PER_HOUR;
const STAY = 3 * MS_PER_HOUR;

/** The aphids after four hours in which a larva visited (or not), looked at every `stepMs`. */
function aphidsAfter(stepMs: number, larvae: number): number {
  const ground = new SurfaceNav(new SurfaceTerrain(20, 5, new Float32Array(441)), 5, [], 0);
  const world = { graphs: [ground], paths: new Pathfinder([ground], [], 2) };
  const prey = new PreyHerd(world, 4);
  for (let k = 0; k < larvae; k++) {
    prey.add({
      ...{ id: k, kind: 'larva', plant: 0, entryCell: 21, exitCell: 21 },
      ...{ arrivesAt: T0 + 7 * 60_000, leavesAt: T0 + 7 * 60_000 + STAY },
    });
  }
  const aphids = new AphidColonies([
    { plant: 0, count: 40, honeydewMg: 0, known: true, worldMs: T0, eggs: 0, stored: 0 },
  ]);
  const state: SimState = { ...createState(3), aphids, prey };
  const system = new AphidSystem(APHID_BALANCE, NO_TENDING, new AphidHunt(PREY_BALANCE));
  const zero = { tick: 0, simMs: simMs(0), bioMs: bioMs(0), wallMs: epochMs(0) };
  for (let t = T0 + stepMs; t <= T0 + 4 * MS_PER_HOUR; t += stepMs) {
    state.clock.advance(simMs(20), 1, epochMs(t));
    const events = new RecordingSink();
    system.update({ ...zero, state, events, dtSim: simMs(0), dtBio: bioMs(0) });
  }
  return aphids.byPlant(0)?.count ?? 0;
}

describe('the ladybird larva at the aphids', () => {
  it('eats its hourly share of them while it is there, and no more', () => {
    const alone = aphidsAfter(60_000, 0);
    const visited = aphidsAfter(60_000, 1);
    const { settleMs, sharePerHour } = PREY_BALANCE.aphids;
    const hours = (STAY - settleMs - PREY_BALANCE.leaveAheadMs) / MS_PER_HOUR;
    // (The fewer aphids grow a little faster: they are less crowded.)
    expect(visited / alone).toBeCloseTo((1 - sharePerHour) ** hours, 2);
  });

  it('takes the same in one long step as in many short ones', () => {
    const live = aphidsAfter(60_000, 2);
    expect(aphidsAfter(MS_PER_HOUR, 2)).toBeCloseTo(live, 9);
    expect(aphidsAfter(4 * MS_PER_HOUR, 2)).toBeCloseTo(live, 9);
  });
});
