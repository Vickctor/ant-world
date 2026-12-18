import { DigPlan } from '@domain/nest/DigPlan';
import { NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import { AIR } from '@domain/soil/SoilMaterial';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import { describe, expect, it } from 'vitest';
import { carvedGrid, MATERIALS } from '../../support/soilFixtures';

const SHAPE = { chamberDepthVoxels: 2, tunnelDepthVoxels: 2, tunnelRadiusVoxels: 1 };
const SX = 30;
const SY = 20;
const SZ = 4;

/** A hollow chamber at x 2…5, y 8…11, from the cut face (z 3) two voxels back. */
const hollow = (x: number, y: number, z: number) => x >= 2 && x <= 5 && y >= 8 && y <= 11 && z >= 2;

/** The floor the diggers stand on: any air (a test needs no real navigation). */
function floorOf(grid: VoxelGrid) {
  return {
    isWalkable: (cell: number) => grid.material(cell) === AIR,
    nearestWalkable: () => -1,
  };
}

function setup() {
  const grid = carvedGrid(SX, SY, SZ, hollow);
  const digging = new NestDigging(NO_DIGGING);
  const plan = new DigPlan({
    grid,
    materials: MATERIALS,
    digging,
    shape: SHAPE,
    floor: floorOf(grid),
  });
  return { grid, digging, plan };
}

const coords = (grid: VoxelGrid, cell: number) => [
  cell % grid.sx,
  Math.floor(cell / grid.sx) % grid.sy,
  Math.floor(cell / (grid.sx * grid.sy)),
];

describe('DigPlan', () => {
  it('has nothing to dig without a mark', () => {
    const { plan } = setup();
    expect([plan.frontCount, plan.left]).toEqual([0, 0]);
    expect(plan.retireDone()).toBe(0);
  });

  it('digs a mark beside a hollow from the hollow, front face first', () => {
    const { grid, digging, plan } = setup();
    digging.add(6, 8, 9, 11);
    expect(plan.left).toBe(4 * 4 * 2);
    // The column next to the chamber, on both rows back from the face.
    expect(plan.frontCount).toBe(4 * 2);
    for (let k = 0; k < plan.frontCount; k++) expect(coords(grid, plan.front(k))[0]).toBe(6);
    expect(coords(grid, plan.front(0))[2]).toBe(SZ - 1);
    const stand = plan.stand(plan.front(0));
    expect(grid.material(stand)).toBe(AIR);
    expect(coords(grid, stand)[0]).toBe(5);
  });

  it('opens a way from the nearest hollow to a mark that touches none', () => {
    const { grid, digging, plan } = setup();
    digging.add(15, 8, 18, 11);
    expect(plan.left).toBe(4 * 4 * 2);
    expect(plan.frontCount).toBeGreaterThan(0);
    // The way starts at the chamber's side, within its width of the line to the mark, and
    // runs along the cut face.
    for (let k = 0; k < plan.frontCount; k++) {
      const [x = 0, y = 0, z = 0] = coords(grid, plan.front(k));
      expect(x).toBeLessThanOrEqual(6);
      expect(y).toBeGreaterThanOrEqual(8 - SHAPE.tunnelRadiusVoxels);
      expect(y).toBeLessThanOrEqual(11 + SHAPE.tunnelRadiusVoxels);
      expect(z).toBeGreaterThanOrEqual(SZ - SHAPE.tunnelDepthVoxels);
    }
  });

  it('follows the soil as it goes, and takes a mark dug out away', () => {
    const { grid, digging, plan } = setup();
    digging.add(6, 8, 7, 9);
    const next = digging.add(6, 10, 7, 11);
    let guard = 0;
    while (digging.first?.id !== next.id && guard++ < 100) {
      expect(plan.frontCount).toBeGreaterThan(0);
      expect(plan.diggable(plan.front(0))).toBe(true);
      grid.set(plan.front(0), AIR);
      plan.retireDone();
    }
    expect(digging.marks).toEqual([next]);
    expect(plan.leftIn(next)).toBeGreaterThan(0);
  });

  it('tells of a mark dug out with its middle on the cut face (M5-02: its dust)', () => {
    const { grid, digging, plan } = setup();
    digging.add(6, 8, 7, 9);
    const told: unknown[] = [];
    const events = { emit: (event: unknown) => told.push(event) };
    let guard = 0;
    while (digging.first && guard++ < 100) {
      grid.set(plan.front(0), AIR);
      plan.retireDone(events as never);
    }
    expect(told).toEqual([{ type: 'DigMarkDone', purpose: null, x: 6.5, y: 8.5 }]);
  });
});
