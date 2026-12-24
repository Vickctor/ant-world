import { BIG_FOREST } from '@content/blueprints/bigForest';
import { Locomotion } from '@domain/agents/Locomotion';
import { ROUTE_ARRIVED, ROUTE_WALKING, RouteFollower } from '@domain/agents/RouteFollower';
import { Occupancy } from '@domain/nav/Occupancy';
import { Pathfinder } from '@domain/nav/Pathfinder';
import { BigForest } from '@domain/world/BigForest';
import { CoarseForestNav } from '@domain/world/CoarseForestNav';
import { REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

const PATIENCE_MS = 1_500;
const STEP_MS = 100;

/** A flat garden; ant 0 walks east, the others stand where a test puts them. */
function setup(ants: number) {
  const surface = new SurfaceNav(new SurfaceTerrain(20, 5, new Float32Array(441)), 5, [], 0);
  const occupancy = new Occupancy([surface.cellCount], 2);
  const moves = new Locomotion(ants, [surface], occupancy);
  const paths = new Pathfinder([surface], [], 4);
  const route = new RouteFollower(moves, paths, 1, { occupancy, patienceMs: PATIENCE_MS });
  const walked = new Uint8Array(1);
  const start = surface.cellAt(-20, 0);
  const goal = surface.cellAt(30, 0);
  moves.place(0, REGION_SURFACE, start, 0);
  moves.speed[0] = 10;
  route.setGoal(0, REGION_SURFACE, goal, 0);
  /** Puts ant `i` standing on (x, z). */
  const stand = (i: number, x: number, z: number) =>
    moves.place(i, REGION_SURFACE, surface.cellAt(x, z), 0);
  return { surface, occupancy, moves, route, walked, start, goal, stand };
}

const pos = new Float32Array(3);

describe('RouteFollower looking for room (M8-05)', () => {
  it('knows whether an ant has its cell to itself', () => {
    const { route, stand } = setup(2);
    expect(route.alone(0)).toBe(true);
    stand(1, -20, 0);
    expect(route.alone(0)).toBe(false);
  });

  it('turns an ant to the emptiest cell beside it, even when all are taken', () => {
    const { surface, moves, route, stand } = setup(10);
    const spots = [-5, 0, 5].flatMap((x) => [-5, 0, 5].map((z) => [x - 20, z] as const));
    const beside = spots.filter(([x, z]) => x !== -20 || z !== 0);
    beside.forEach(([x, z], k) => {
      stand(k + 1, x, z);
    });
    // A second ant beside one of them leaves another cell the emptier.
    stand(9, -15, 0);
    for (const draw of [0, 0.3, 0.6, 0.99]) {
      moves.clearTarget(0);
      route.sidestep(0, draw);
      expect(moves.target[0]).toBeGreaterThanOrEqual(0);
      expect(moves.target[0]).not.toBe(surface.cellAt(-15, 0));
    }
  });
});

describe('RouteFollower in a crowd (M1-11)', () => {
  it('counts every ant in the cell it walks to, or stands on', () => {
    const { surface, occupancy, moves, route, walked, start } = setup(1);
    expect(occupancy.count(REGION_SURFACE, start)).toBe(1);
    route.walk(0, 1, walked, STEP_MS, STEP_MS);
    const next = moves.target[0] ?? -1;
    expect(next).toBe(surface.cellAt(-15, 0));
    expect(occupancy.count(REGION_SURFACE, start)).toBe(0);
    expect(occupancy.count(REGION_SURFACE, next)).toBe(1);
    moves.clearTarget(0);
    expect(occupancy.count(REGION_SURFACE, next)).toBe(0);
    expect(occupancy.count(REGION_SURFACE, start)).toBe(1);
  });

  it('keeps right round a full cell', () => {
    const { surface, moves, route, walked, stand } = setup(3);
    stand(1, -15, 0);
    stand(2, -15, 0);
    expect(route.walk(0, 1, walked, STEP_MS, STEP_MS)).toBe(ROUTE_WALKING);
    const aside = moves.target[0] ?? -1;
    expect(aside).toBeGreaterThanOrEqual(0);
    expect(aside).not.toBe(surface.cellAt(-15, 0));
    // Facing east (+x) with up +y, its right is +z.
    surface.anchor(aside, pos, 0);
    expect(pos[2]).toBeGreaterThan(0);
  });

  it('waits when every way on is full, and pushes through on its turn', () => {
    const { surface, moves, route, walked, stand } = setup(13);
    // Two on each of the three cells ahead and the two beside it.
    const blocked: [number, number][] = [
      [-15, -5],
      [-15, 0],
      [-15, 5],
      [-20, -5],
      [-20, 5],
      [-25, -5],
    ];
    blocked.forEach(([x, z], k) => {
      stand(1 + 2 * k, x, z);
      stand(2 + 2 * k, x, z);
    });
    let waited = 0;
    let now = STEP_MS;
    for (; now <= 2 * PATIENCE_MS && !moves.hasTarget(0); now += STEP_MS) {
      route.walk(0, 1, walked, now, STEP_MS);
      if (!moves.hasTarget(0)) waited++;
    }
    expect(waited).toBeGreaterThan(0);
    expect(waited).toBeLessThanOrEqual(PATIENCE_MS / STEP_MS);
    expect(moves.target[0]).toBe(surface.cellAt(-15, 0));
  });

  it('always lets an ant onto its goal cell', () => {
    const { surface, moves, route, walked, stand } = setup(3);
    const goal = surface.cellAt(-15, 0);
    route.setGoal(0, REGION_SURFACE, goal, 0);
    stand(1, -15, 0);
    stand(2, -15, 0);
    route.walk(0, 1, walked, STEP_MS, STEP_MS);
    expect(moves.target[0]).toBe(goal);
  });
});

describe('RouteFollower on coarse open ground (M7-02c2c1)', () => {
  it('walks on within its goal cell to its stop, where the cell’s middle is too far', () => {
    const nav = new CoarseForestNav(new BigForest(BIG_FOREST), 1.5);
    const moves = new Locomotion(1, [nav]);
    const route = new RouteFollower(moves, new Pathfinder([nav], [], 4), 1);
    const walked = new Uint8Array(1);
    const start = nav.nearestWalkable(-3_000, 0, 3);
    const goal = nav.nearestWalkable(-3_400, 0, 3);
    const { x, z } = nav.centreOf(goal);
    moves.place(0, 0, start, 0);
    moves.speed[0] = 10;
    // A stop 35 mm off the goal cell's middle, to be met within 5 mm.
    route.setGoalNear(0, 0, goal, x + 35, z + 20, 5, 0);
    let status = ROUTE_WALKING;
    for (let k = 0; k < 2_000 && status !== ROUTE_ARRIVED; k++) {
      status = route.walk(0, 10, walked, k * STEP_MS, STEP_MS);
    }
    expect(status).toBe(ROUTE_ARRIVED);
    moves.position(0, pos, 0);
    expect(Math.hypot((pos[0] ?? 0) - x - 35, (pos[2] ?? 0) - z - 20)).toBeLessThanOrEqual(5);
  });
});
