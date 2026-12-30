import { LABOR_BALANCE } from '@content/balance/labor';
import { StateHasher } from '@domain/core/StateHasher';
import { DigPlan } from '@domain/nest/DigPlan';
import { NestArchitect } from '@domain/nest/NestArchitect';
import { inMark, NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import { AIR } from '@domain/soil/SoilMaterial';
import { vaultHolds } from '@domain/soil/StabilityRule';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import { NestZones } from '@domain/world/NestZones';
import { parseZones } from '@domain/world/parseZones';
import type { Zone } from '@domain/world/Zone';
import { describe, expect, it } from 'vitest';
import { carvedGrid, MATERIALS, starterNest } from '../../support/soilFixtures';

const RULES = LABOR_BALANCE.dig.chambers;
const LIMITS = { maxMarks: 3, roofVoxels: 3, depthVoxels: 4 };
const STONE = MATERIALS.idOf('stone');
const SAND = MATERIALS.idOf('sand');
const START: readonly Zone[] = [{ id: 0, purpose: 'store', x: 5, y: 5, radiusX: 3, radiusY: 2 }];

function nest(carve: (x: number, y: number, z: number) => boolean = () => false) {
  const grid = carvedGrid(60, 40, 4, carve);
  const architect = new NestArchitect({ grid, materials: MATERIALS, rules: RULES, limits: LIMITS });
  return { grid, architect, digging: new NestDigging(NO_DIGGING), zones: new NestZones(START, []) };
}

function fill(grid: VoxelGrid, x0: number, x1: number, y0: number, y1: number, id: number) {
  for (let z = 0; z < grid.sz; z++) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) grid.set(grid.index(x, y, z), id);
  }
}

describe('NestArchitect', () => {
  it('sizes a chamber by its purpose, centred on the click', () => {
    const { architect } = nest();
    expect(architect.box('brood', 30, 20)).toEqual({ x0: 24, y0: 17, x1: 36, y1: 23 });
    expect(architect.box('wintering', 30, 20)).toEqual({ x0: 25, y0: 18, x1: 35, y1: 22 });
    // A mark lies on the grid, and a save takes only whole voxels.
    for (const radii of Object.values(RULES.radii))
      expect(radii.every(Number.isInteger)).toBe(true);
  });

  it('takes a chamber in sound loam, away from every hollow', () => {
    const { architect, digging, zones } = nest();
    expect(architect.check(digging, zones, 'brood', 30, 20)).toBeNull();
  });

  it('keeps the sun chamber’s place free (M3-02b)', () => {
    const { grid, digging, zones } = nest();
    const reserved = { x0: 40, y0: 18, x1: 50, y1: 22 };
    const parts = { grid, materials: MATERIALS, rules: RULES, limits: LIMITS, reserved };
    const architect = new NestArchitect(parts);
    expect(architect.check(digging, zones, 'brood', 42, 20)).toBe('too-close');
    expect(architect.check(digging, zones, 'brood', 20, 20)).toBeNull();
  });

  it('refuses a place outside the nest, too shallow, near a hollow or a mark, or too many', () => {
    const { architect, digging, zones } = nest((x, y) => x === 30 && y === 25);
    expect(architect.check(digging, zones, 'brood', 3, 20)).toBe('outside-nest');
    expect(architect.check(digging, zones, 'brood', 30, 35)).toBe('too-shallow');
    expect(architect.check(digging, zones, 'brood', 30, 20)).toBe('too-close');
    digging.add(40, 5, 50, 10, null);
    expect(architect.check(digging, zones, 'brood', 45, 15)).toBe('too-close');
    digging.add(2, 30, 4, 32, null);
    digging.add(55, 30, 57, 32, null);
    expect(architect.check(digging, zones, 'brood', 15, 12)).toBe('too-many');
  });

  it('refuses a chamber in stone, or wider than the soil over it carries', () => {
    const stony = nest();
    fill(stony.grid, 24, 36, 17, 23, STONE);
    expect(stony.architect.check(stony.digging, stony.zones, 'brood', 30, 20)).toBe('stony');
    const sandy = nest();
    fill(sandy.grid, 20, 40, 24, 24, SAND);
    // Damp sand carries a chamber (ADR-0161), but not any width.
    expect(sandy.architect.check(sandy.digging, sandy.zones, 'brood', 30, 20)).toBeNull();
    const vault = (width: number) =>
      vaultHolds(
        sandy.grid,
        MATERIALS,
        { x0: 22, y0: 20, x1: 21 + width, y1: 23, depthVoxels: 4 },
        RULES.vaultFactor,
      );
    expect([vault(15), vault(16)]).toEqual([true, false]);
  });

  it('lets the starting nest take a chamber of every purpose in the sand and in the clay under it', () => {
    const grid = starterNest();
    const architect = new NestArchitect({
      grid,
      materials: MATERIALS,
      rules: RULES,
      limits: LIMITS,
    });
    const digging = new NestDigging(NO_DIGGING);
    const zones = new NestZones(START, []);
    // Depth 88 (clay) and depth 60 (sand), well away from the hollows.
    for (const purpose of ['brood', 'store', 'wintering', 'treasury'] as const) {
      expect(architect.check(digging, zones, purpose, 120, 11)).toBeNull();
      expect(architect.check(digging, zones, purpose, 120, 39)).toBeNull();
    }
  });
});

describe('chamber marks and the zones they become', () => {
  it('a chamber mark is the ellipse in its rectangle; a plain mark the whole rectangle', () => {
    const chamber = { id: 1, x0: 0, y0: 0, x1: 12, y1: 6, purpose: 'brood' as const };
    expect(inMark(chamber, 6, 3)).toBe(true);
    expect(inMark(chamber, 0, 0)).toBe(false);
    expect(inMark({ ...chamber, purpose: null }, 0, 0)).toBe(true);
  });

  it('digs a marked chamber and makes it a zone, which the save keeps', () => {
    const grid = carvedGrid(60, 40, 4, (x, y) => y === 20 && x >= 10 && x <= 23);
    const digging = new NestDigging(NO_DIGGING);
    const zones = new NestZones(START, []);
    const told: Zone[] = [];
    zones.listen((zone) => told.push(zone));
    const floor = {
      isWalkable: (cell: number) => grid.material(cell) === AIR,
      nearestWalkable: () => -1,
    };
    const plan = new DigPlan({
      grid,
      materials: MATERIALS,
      digging,
      shape: { chamberDepthVoxels: 4, tunnelDepthVoxels: 3, tunnelRadiusVoxels: 1.5 },
      floor,
      zones,
    });
    digging.add(24, 17, 36, 23, 'brood');
    for (let guard = 0; guard < 2_000 && plan.frontCount > 0; guard++) grid.set(plan.front(0), AIR);
    expect(plan.left).toBe(0);
    expect(plan.retireDone()).toBe(1);
    expect(zones.list).toHaveLength(2);
    expect(told).toEqual([{ id: 1, purpose: 'brood', x: 30, y: 20, radiusX: 6, radiusY: 3 }]);
    expect(zones.count('brood')).toBe(1);
    // The corners of the rectangle stay soil: the chamber is round.
    expect(grid.materialAt(24, 17, 3)).not.toBe(AIR);
    const saved = zones.save();
    expect(parseZones(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    const again = new NestZones(START, saved);
    expect(again.list).toEqual(zones.list);
    const hash = (z: NestZones) => new StateHasher().add(z).digest();
    expect(hash(again)).toBe(hash(zones));
    expect(() =>
      parseZones([{ purpose: 'kitchen', x: 1, y: 1, radiusX: 1, radiusY: 1 }]),
    ).toThrow();
  });
});
