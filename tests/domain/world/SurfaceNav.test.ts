import { MAX_NEIGHBORS } from '@domain/nav/NavGraph';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';

/** A 100 mm patch sloping up along x: height = x / 10 + 5. */
function slope(): SurfaceTerrain {
  const cells = 20;
  const cellMm = 5;
  const heights = new Float32Array((cells + 1) ** 2);
  for (let j = 0; j <= cells; j++) {
    for (let i = 0; i <= cells; i++) {
      heights[j * (cells + 1) + i] = (-50 + i * cellMm) / 10 + 5;
    }
  }
  return new SurfaceTerrain(cells, cellMm, heights);
}

describe('SurfaceTerrain', () => {
  it('interpolates like the mesh and is flat off the patch', () => {
    const terrain = slope();
    expect(terrain.heightAt(12.5, 3)).toBeCloseTo(6.25, 5);
    expect(terrain.heightAt(80, 0)).toBe(0);
    const n = new Float32Array(3);
    terrain.normalAt(0, 0, n);
    expect(n[0]).toBeLessThan(0);
    expect(Math.hypot(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0)).toBeCloseTo(1, 5);
  });

  it('refuses a height field of the wrong size', () => {
    expect(() => new SurfaceTerrain(4, 5, new Float32Array(10))).toThrow(RangeError);
  });
});

describe('SurfaceNav', () => {
  const stone = { x: 0, z: 0, radius: 10 };

  it('blocks the patch edge and around obstacles, with clearance', () => {
    const nav = new SurfaceNav(slope(), 5, [stone], 2);
    expect(nav.side).toBe(20);
    expect(nav.isWalkable(nav.cellAt(-48, 0))).toBe(false);
    expect(nav.isWalkable(nav.cellAt(0, 0))).toBe(false);
    // Centre (7.5, 7.5): 10.6 mm from the stone, outside it but inside the clearance.
    expect(nav.isWalkable(nav.cellAt(8, 8))).toBe(false);
    expect(nav.isWalkable(nav.cellAt(11, 0))).toBe(true);
    expect(nav.isWalkable(nav.cellAt(20, 20))).toBe(true);
    expect(nav.walkableCount).toBeLessThan(18 * 18);
  });

  it('has no line of sight through an obstacle, and one beside it', () => {
    const nav = new SurfaceNav(slope(), 5, [stone], 2);
    expect(nav.lineOfSight(nav.cellAt(-30, 0), nav.cellAt(30, 0))).toBe(false);
    expect(nav.lineOfSight(nav.cellAt(-30, 30), nav.cellAt(30, 30))).toBe(true);
  });

  it('does not cut corners between two blocked cells', () => {
    const nav = new SurfaceNav(slope(), 5, [], 0);
    const cells = new Int32Array(MAX_NEIGHBORS);
    const costs = new Uint8Array(MAX_NEIGHBORS);
    expect(nav.neighbors(nav.cellAt(0, 0), cells, costs)).toBe(8);
    // Next to the edge fence: the three cells on the fence side are missing.
    expect(nav.neighbors(nav.cellAt(-42, 0), cells, costs)).toBe(5);
  });

  it('puts anchors and moving ants on the ground', () => {
    const terrain = slope();
    const nav = new SurfaceNav(terrain, 5, [], 0);
    const anchor = new Float32Array(6);
    nav.anchor(nav.cellAt(20, 20), anchor, 0);
    expect(anchor[1]).toBeCloseTo(terrain.heightAt(anchor[0] ?? 0, anchor[2] ?? 0), 5);
    const pos = Float32Array.of(13, 99, -7);
    const up = new Float32Array(3);
    expect(nav.conform(pos, 0, up, 0)).toBe(true);
    expect(pos[1]).toBeCloseTo(terrain.heightAt(13, -7), 5);
    expect(up[1]).toBeGreaterThan(0.9);
  });

  it('finds the nearest free cell next to a blocked one', () => {
    const nav = new SurfaceNav(slope(), 5, [stone], 2);
    const cell = nav.nearestWalkable(0, 0, 4);
    expect(cell).toBeGreaterThanOrEqual(0);
    expect(nav.isWalkable(cell)).toBe(true);
    expect(nav.nearestWalkable(0, 0, 1)).toBe(-1);
  });

  it('puts the avoid marks’ cost on the cells inside them, and on no others', () => {
    const nav = new SurfaceNav(slope(), 5, [], 0);
    const version = nav.version;
    nav.setAvoided(
      [
        { id: 1, kind: 'avoid', x: 20, z: 20, radiusMm: 12 },
        { id: 2, kind: 'gather', x: -20, z: -20, radiusMm: 12 },
      ],
      40,
    );
    expect(nav.version).toBe(version + 1);
    expect(nav.cellCost[nav.cellAt(20, 20)]).toBe(40);
    expect(nav.cellCost[nav.cellAt(28, 20)]).toBe(40);
    expect(nav.cellCost[nav.cellAt(34, 20)]).toBe(0);
    // A gather mark costs nothing.
    expect(nav.cellCost[nav.cellAt(-20, -20)]).toBe(0);
    expect([...nav.cellCost].filter((c) => c > 0).length).toBeGreaterThan(12);
    nav.setAvoided([], 40);
    expect([...nav.cellCost].every((c) => c === 0)).toBe(true);
  });

  it('makes the cells off a laid trail cost a little more, till it is gone', () => {
    const ground = { halfWidthMm: 4, offTrailStepCost: 3 };
    const nav = new SurfaceNav(slope(), 5, [], 0, ground);
    const line = { slot: 2, points: [-30, 2, 0, 2, 0, 30] };
    const cost = (x: number, z: number) => nav.cellCost[nav.cellAt(x, z)];
    nav.setTrails([{ ...line, laid: false }]);
    nav.setAvoided([], 40);
    expect([cost(-20, 2), cost(20, -20)]).toEqual([0, 0]);
    nav.setTrails([{ ...line, laid: true }]);
    nav.setAvoided([{ id: 1, kind: 'avoid', x: 0, z: 25, radiusMm: 8 }], 40);
    expect([cost(-20, 2), cost(1, 12), cost(20, -20), cost(1, 25)]).toEqual([0, 0, 3, 40]);
    expect([nav.trailAt(nav.cellAt(-20, 2)), nav.trailAt(nav.cellAt(20, -20))]).toEqual([2, 0]);
    nav.setTrails([]);
    nav.setAvoided([], 40);
    expect([cost(20, -20), nav.trailAt(nav.cellAt(-20, 2))]).toEqual([0, 0]);
  });

  it('sees no short cut through an avoid mark, but out of one', () => {
    const nav = new SurfaceNav(slope(), 5, [], 0);
    nav.setAvoided([{ id: 1, kind: 'avoid', x: 0, z: 0, radiusMm: 10 }], 40);
    const west = nav.cellAt(-30, 0);
    const east = nav.cellAt(30, 0);
    expect(nav.lineOfSight(west, east)).toBe(false);
    expect(nav.lineOfSight(nav.cellAt(-30, 20), nav.cellAt(30, 20))).toBe(true);
    expect(nav.lineOfSight(nav.cellAt(0, 0), east)).toBe(true);
  });
});
