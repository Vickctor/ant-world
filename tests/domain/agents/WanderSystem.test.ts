import { SnapshotBuffer } from '@application/SnapshotBuffer';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { Locomotion } from '@domain/agents/Locomotion';
import {
  uniformWalkers,
  type WanderGoals,
  type WanderRole,
  WanderSystem,
} from '@domain/agents/WanderSystem';
import { SeededRng } from '@domain/core/SeededRng';
import { NavSpace } from '@domain/nav/NavSpace';
import { Pathfinder } from '@domain/nav/Pathfinder';
import { NPC_PERIOD_MS } from '@domain/sim/timing';
import { depthToY } from '@domain/soil/NestBlueprint';
import { AIR } from '@domain/soil/SoilMaterial';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';
import { starterNest } from '../../support/soilFixtures';
import { createTestSimulation, wallAt } from '../../support/testSimulation';

function role(goals: WanderGoals, outsideShare: number): WanderRole {
  return { goals, outsideShare, speedMmPerS: [10, 16], pauseMs: [400, 2_500], start: 'anywhere' };
}

function world(ants: number, outsideShare: number, seed = 5) {
  const grid = starterNest();
  const nest = new NavSpace(grid);
  const cells = 40;
  const heights = new Float32Array((cells + 1) ** 2);
  for (let j = 0; j <= cells; j++) {
    for (let i = 0; i <= cells; i++) {
      heights[j * (cells + 1) + i] = 2 * Math.sin(i * 0.3) * Math.cos(j * 0.2);
    }
  }
  const surface = new SurfaceNav(
    new SurfaceTerrain(cells, 5, heights),
    5,
    [{ x: -30, z: 20, radius: 12 }],
    1.5,
  );
  const surfaceEntrance = surface.cellAt(0, 0);
  const nestEntrance = nest.nearestWalkable(NEST_SLICE.entranceXVoxel, grid.sy - 1, grid.sz - 1, 2);
  const paths = new Pathfinder(
    [surface, nest],
    [
      {
        a: { region: REGION_SURFACE, cell: surfaceEntrance },
        b: { region: REGION_NEST, cell: nestEntrance },
      },
    ],
    16,
  );
  const nestGoals = NEST_SLICE.chambers
    .map(({ centre: [cx, depth] }) =>
      nest.floorBelow(cx, Math.round(depthToY(NEST_SLICE, depth)), grid.sz - 1),
    )
    .filter((cell) => cell >= 0);
  const surfaceGoals = [surface.cellAt(-60, -60), surface.cellAt(60, -40), surface.cellAt(40, 60)];
  const snapshots = new SnapshotBuffer(ants);
  const moves = new Locomotion(ants, [surface, nest]);
  const wander = new WanderSystem(
    moves,
    paths,
    nest,
    [role({ surface: surfaceGoals, nest: nestGoals }, outsideShare)],
    uniformWalkers(ants),
    4,
    new SeededRng(seed),
    snapshots,
  );
  const sim = createTestSimulation({ systems: [wander] });
  return {
    grid,
    nest,
    paths,
    moves,
    wander,
    snapshots,
    nestGoals,
    sim,
    surfaceEntrance,
    nestEntrance,
  };
}

function run(sim: ReturnType<typeof createTestSimulation>, seconds: number): void {
  const steps = (seconds * 1_000) / sim.simulation.stepMs;
  for (let i = 0; i < steps; i++) sim.simulation.step(wallAt(sim.simulation.clock.tick + 1));
}

describe('WanderSystem', () => {
  it('needs a waypoint in every region a role can choose', () => {
    const { moves, paths, nest, snapshots } = world(1, 0.5);
    expect(
      () =>
        new WanderSystem(
          moves,
          paths,
          nest,
          [role({ surface: [], nest: [1] }, 0.5)],
          uniformWalkers(1),
          1,
          new SeededRng(1),
          snapshots,
        ),
    ).toThrow(RangeError);
  });

  it('splits the ants between garden and nest by the outside share', () => {
    expect(world(200, 1).wander.countIn(REGION_SURFACE)).toBe(200);
    expect(world(200, 0).wander.countIn(REGION_NEST)).toBe(200);
    const mixed = world(200, 0.5).wander;
    expect(mixed.countIn(REGION_SURFACE)).toBeGreaterThan(60);
    expect(mixed.countIn(REGION_NEST)).toBeGreaterThan(60);
  });

  it('keeps every ant on a walkable cell and moving through the snapshots', () => {
    const { sim, moves, paths, snapshots } = world(60, 0.5);
    const before = snapshots.current.antPose.slice(0, 60 * 7);
    run(sim, 20);
    for (let i = 0; i < 60; i++) {
      expect(paths.graph(moves.region[i] ?? 0).isWalkable(moves.cell[i] ?? 0)).toBe(true);
    }
    expect(snapshots.current.simMs - snapshots.previous.simMs).toBe(NPC_PERIOD_MS);
    expect(snapshots.current.antCount).toBe(60);
    let moved = 0;
    for (let i = 0; i < 60; i++) {
      const o = i * 7;
      const d = Math.hypot(
        (snapshots.current.antPose[o] ?? 0) - (before[o] ?? 0),
        (snapshots.current.antPose[o + 2] ?? 0) - (before[o + 2] ?? 0),
      );
      if (d > 5) moved++;
    }
    expect(moved).toBeGreaterThan(40);
  });

  it('sends ants out through the entrance and back in', () => {
    const { sim, wander, snapshots } = world(40, 0.5, 9);
    let crossings = 0;
    const regions = Uint8Array.from(
      { length: 40 },
      (_, i) => snapshots.current.antVisual[i * 4] ?? 0,
    );
    for (let second = 0; second < 90; second++) {
      run(sim, 1);
      for (let i = 0; i < 40; i++) {
        const region = snapshots.current.antVisual[i * 4] ?? 0;
        if (region !== regions[i]) {
          crossings++;
          // A region change is a new generation: the view does not interpolate across it.
          expect(snapshots.current.antGen[i]).not.toBe(0);
          regions[i] = region;
        }
      }
    }
    expect(crossings).toBeGreaterThan(5);
    expect(wander.countIn(REGION_SURFACE) + wander.countIn(REGION_NEST)).toBe(40);
  });

  it('is deterministic: the same seed gives the same ants', () => {
    const a = world(50, 0.5, 3);
    const b = world(50, 0.5, 3);
    run(a.sim, 15);
    run(b.sim, 15);
    expect(Array.from(a.snapshots.current.antPose)).toEqual(
      Array.from(b.snapshots.current.antPose),
    );
  });

  it('follows digging: ants are never left inside filled soil', () => {
    const { sim, grid, moves, paths } = world(80, 0, 4);
    run(sim, 5);
    // Fill the whole upper half of the nest: many ants are buried and must be moved out.
    for (let y = 50; y < grid.sy; y++) {
      for (let x = 0; x < grid.sx; x++) {
        for (let z = 0; z < grid.sz; z++) {
          const cell = grid.index(x, y, z);
          if (grid.material(cell) === AIR && x !== NEST_SLICE.entranceXVoxel) grid.set(cell, 2);
        }
      }
    }
    run(sim, 2);
    for (let i = 0; i < 80; i++) {
      expect(paths.graph(moves.region[i] ?? 0).isWalkable(moves.cell[i] ?? 0)).toBe(true);
    }
  });
});
