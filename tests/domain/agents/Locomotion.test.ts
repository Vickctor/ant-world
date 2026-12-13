import { Locomotion } from '@domain/agents/Locomotion';
import { NavSpace } from '@domain/nav/NavSpace';
import { REGION_NEST, REGION_SURFACE } from '@domain/world/Region';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';
import { carvedGrid } from '../../support/soilFixtures';

function hilly(): SurfaceTerrain {
  const cells = 20;
  const heights = new Float32Array((cells + 1) ** 2);
  for (let j = 0; j <= cells; j++) {
    for (let i = 0; i <= cells; i++) {
      heights[j * (cells + 1) + i] = 3 * Math.sin(i * 0.4) + 2 * Math.cos(j * 0.3);
    }
  }
  return new SurfaceTerrain(cells, 5, heights);
}

/** The quaternion's rotated +Y (up) and +Z (forward). */
function axes(pose: Float32Array): { up: number[]; forward: number[] } {
  const [x, y, z, w] = [pose[3] ?? 0, pose[4] ?? 0, pose[5] ?? 0, pose[6] ?? 1];
  return {
    up: [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    forward: [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  };
}

describe('Locomotion', () => {
  it('walks to the target anchor and reports the distance left over', () => {
    const terrain = hilly();
    const surface = new SurfaceNav(terrain, 5, [], 0);
    const moves = new Locomotion(1, [surface]);
    moves.place(0, REGION_SURFACE, surface.cellAt(0, 0), 0);
    moves.setTarget(0, surface.cellAt(5, 0));
    expect(moves.move(0, 2)).toBe(0);
    expect(moves.cell[0]).toBe(surface.cellAt(0, 0));
    const pos = new Float32Array(3);
    moves.position(0, pos, 0);
    expect(pos[1]).toBeCloseTo(terrain.heightAt(pos[0] ?? 0, pos[2] ?? 0), 4);
    const left = moves.move(0, 10);
    expect(left).toBeGreaterThan(0);
    expect(moves.cell[0]).toBe(surface.cellAt(5, 0));
    expect(moves.hasTarget(0)).toBe(false);
  });

  it('turns towards the travel direction at a limited rate', () => {
    const surface = new SurfaceNav(new SurfaceTerrain(20, 5, new Float32Array(441)), 5, [], 0);
    const moves = new Locomotion(1, [surface]);
    moves.place(0, REGION_SURFACE, surface.cellAt(0, 0), 0);
    moves.setTarget(0, surface.cellAt(0, 20));
    moves.move(0, 1);
    const pose = new Float32Array(7);
    moves.writePose(0, pose, 0);
    const before = axes(pose).forward;
    expect(before[0]).toBeCloseTo(1, 3);
    moves.orient(0, 0.05, true);
    moves.writePose(0, pose, 0);
    const turned = axes(pose).forward;
    const angle = Math.acos(
      Math.max(
        -1,
        Math.min(1, (turned[0] ?? 0) * (before[0] ?? 0) + (turned[2] ?? 0) * (before[2] ?? 0)),
      ),
    );
    expect(angle).toBeCloseTo(0.35, 2);
    for (let k = 0; k < 20; k++) moves.orient(0, 0.05, true);
    moves.writePose(0, pose, 0);
    expect(axes(pose).forward[2]).toBeCloseTo(1, 3);
  });

  it('keeps up on the ground normal and forward across it on a slope', () => {
    const terrain = hilly();
    const surface = new SurfaceNav(terrain, 5, [], 0);
    const moves = new Locomotion(1, [surface]);
    moves.place(0, REGION_SURFACE, surface.cellAt(10, 10), 1);
    moves.setTarget(0, surface.cellAt(30, 10));
    const pose = new Float32Array(7);
    for (let k = 0; k < 30; k++) {
      moves.move(0, 1);
      moves.orient(0, 0.1, true);
      moves.writePose(0, pose, 0);
      const { up, forward } = axes(pose);
      const normal = new Float32Array(3);
      terrain.normalAt(pose[0] ?? 0, pose[2] ?? 0, normal);
      expect(
        (up[0] ?? 0) * (normal[0] ?? 0) +
          (up[1] ?? 0) * (normal[1] ?? 0) +
          (up[2] ?? 0) * (normal[2] ?? 0),
      ).toBeCloseTo(1, 3);
      expect(
        (up[0] ?? 0) * (forward[0] ?? 0) +
          (up[1] ?? 0) * (forward[1] ?? 0) +
          (up[2] ?? 0) * (forward[2] ?? 0),
      ).toBeCloseTo(0, 3);
    }
  });

  it('climbs from the floor onto a wall, its up following the surface', () => {
    // A tunnel floor at y 1 meeting a wall at x 6.
    const grid = carvedGrid(8, 8, 3, (x, y, z) => z === 1 && x >= 1 && x <= 5 && y >= 1 && y <= 6);
    const nest = new NavSpace(grid);
    const moves = new Locomotion(1, [nest, nest]);
    moves.place(0, REGION_NEST, grid.index(4, 1, 1), 0);
    const pose = new Float32Array(7);
    for (const cell of [
      grid.index(5, 1, 1),
      grid.index(5, 2, 1),
      grid.index(5, 3, 1),
      grid.index(5, 4, 1),
    ]) {
      moves.setTarget(0, cell);
      for (let k = 0; k < 20 && moves.hasTarget(0); k++) {
        moves.move(0, 0.3);
        moves.orient(0, 0.05, true);
      }
    }
    for (let k = 0; k < 10; k++) moves.orient(0, 0.05, false);
    moves.writePose(0, pose, 0);
    const { up } = axes(pose);
    // On the wall at x = 6 the ant's up points along −x (back into the tunnel).
    expect(up[0]).toBeLessThan(-0.6);
  });
});
