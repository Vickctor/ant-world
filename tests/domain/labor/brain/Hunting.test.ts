import { HUNT_BALANCE } from '@content/balance/hunt';
import { STATE_MOVING, STEP_FIGHT, STEP_SEIZE } from '@domain/labor/AntAgents';
import { Hunting } from '@domain/labor/brain/Hunting';
import { describe, expect, it } from 'vitest';

const RADIUS_MM = 2;
const STEP_S = 0.02;
const ANT_MM_S = 12;

/** One ant beside an insect that creeps on at `mmPerS`; how long until it holds it (s). */
function seizes(mmPerS: number, roll: number): number {
  const prey = { id: 7, kind: 'nymph', x: 0 };
  const own = { x: -(RADIUS_MM + HUNT_BALANCE.reachMm + 3), z: 0 };
  let target: { x: number; z: number } | null = null;
  const agents = { ids: [1], item: [prey.id], step: [0], state: [STATE_MOVING], task: [0] };
  const kit = {
    agents,
    moves: {
      region: [0],
      position: (_: number, out: Float32Array) => out.set([own.x, 0, own.z]),
      hasTarget: () => target !== null,
      aimAt: (_: number, _cell: number, x: number, z: number) => {
        target = { x, z };
      },
      move: (_: number, budget: number) => {
        if (!target) return;
        const [dx, dz] = [target.x - own.x, target.z - own.z];
        const share = Math.min(
          1,
          (budget * ANT_MM_S * STEP_S) / Math.max(1e-6, Math.hypot(dx, dz)),
        );
        own.x += dx * share;
        own.z += dz * share;
        if (share === 1) target = null;
      },
    },
    places: { far: null },
    rng: { float: () => roll },
    work: (i: number, step: number) => {
      agents.step[i] = step;
    },
  };
  const squad = { id: 1, attacking: true, order: { prey: prey.id, awake: true } };
  const ctx = {
    ...{ sheltering: false, resting: false, squads: { of: () => squad } },
    prey: {
      byId: () => prey,
      groundOf: () => 0,
      spot: ({ x }: typeof prey, out: Float32Array) => out.set([x, 0]),
    },
  };
  const surface = { cellMm: 5, nearestWalkable: () => 0 };
  const radii = { nymph: RADIUS_MM };
  const hunting = new Hunting(kit as never, surface as never, HUNT_BALANCE, radii as never);
  hunting.arrive(0, 0, ctx as never);
  for (let s = 0; s < 20; s += STEP_S) {
    if (agents.step[0] === STEP_FIGHT) return s;
    prey.x += mmPerS * STEP_S;
    hunting.walk(0, STEP_SEIZE, 1, ctx as never);
  }
  return Number.POSITIVE_INFINITY;
}

describe('Hunting', () => {
  it('goes straight after an insect that creeps on, and soon holds it, whichever side it took', () => {
    for (const roll of [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1]) {
      expect(seizes(4, roll)).toBeLessThan(0.9);
    }
  });
});
