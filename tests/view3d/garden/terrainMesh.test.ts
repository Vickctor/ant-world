import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { GardenGround } from '@domain/world/GardenGround';
import { SurfaceRaise } from '@domain/world/SurfaceRaise';
import { buildTerrainMesh, buildTerrainSkirt, rewriteTerrain } from '@view3d/garden/terrainMesh';
import { describe, expect, it } from 'vitest';

const ground = new GardenGround(GARDEN_PATCH);
const mesh = buildTerrainMesh(ground);

describe('buildTerrainMesh', () => {
  it('builds a grid of two triangles per cell over the patch', () => {
    const cells = ground.terrain.cells;
    const side = cells + 1;
    expect(mesh.positions.length).toBe(side * side * 3);
    expect(mesh.colors.length).toBe(side * side * 4);
    expect(mesh.indices.length).toBe(cells * cells * 6);
  });

  it('draws the ground exactly where the model has it', () => {
    for (let v = 0; v < mesh.positions.length / 3; v += 37) {
      const x = mesh.positions[v * 3] ?? 0;
      const z = mesh.positions[v * 3 + 2] ?? 0;
      expect(ground.terrain.heightAt(x, z)).toBeCloseTo(mesh.positions[v * 3 + 1] ?? 0, 4);
    }
  });

  it('gives unit normals that lean away from the mound', () => {
    const { entrance } = GARDEN_PATCH;
    const c = ground.terrain.cellMm;
    const side = ground.terrain.cells + 1;
    const i = Math.round((entrance.x + 22 + ground.halfMm) / c);
    const j = Math.round((entrance.z + ground.halfMm) / c);
    const v = j * side + i;
    const n = [
      mesh.normals[v * 3] ?? 0,
      mesh.normals[v * 3 + 1] ?? 0,
      mesh.normals[v * 3 + 2] ?? 0,
    ];
    expect(Math.hypot(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0)).toBeCloseTo(1, 5);
    expect(n[0]).toBeGreaterThan(0);
  });

  it('darkens the entrance hole', () => {
    const { entrance } = GARDEN_PATCH;
    const c = ground.terrain.cellMm;
    const side = ground.terrain.cells + 1;
    const at = (x: number, z: number) =>
      Math.round((z + ground.halfMm) / c) * side + Math.round((x + ground.halfMm) / c);
    const hole = at(entrance.x, entrance.z);
    const beside = at(entrance.x + 60, entrance.z);
    expect(mesh.colors[hole * 4 + 3]).toBeLessThan(mesh.colors[beside * 4 + 3] ?? 0);
    expect(mesh.colors[hole * 4]).toBeLessThan(mesh.colors[beside * 4] ?? 0);
  });
});

describe('the normals (ADR-0152)', () => {
  it('from the height grid are as good as the continuous shape’s', () => {
    const { normals, positions } = mesh;
    const e = 0.5;
    let far = 0;
    const count = positions.length / 3;
    for (let v = 0; v < count; v++) {
      const [x, z] = [positions[v * 3] ?? 0, positions[v * 3 + 2] ?? 0];
      const hx = ground.shapeHeight(x + e, z) - ground.shapeHeight(x - e, z);
      const hz = ground.shapeHeight(x, z + e) - ground.shapeHeight(x, z - e);
      const [nx = 0, ny = 0, nz = 0] = normals.subarray(v * 3, v * 3 + 3);
      const cos = (ny - hx * nx - hz * nz) / Math.hypot(hx, 1, hz);
      if (Math.acos(Math.min(1, cos)) > (2 * Math.PI) / 180) far++;
    }
    expect(far / count).toBeLessThan(0.01);
  });
});

describe('buildTerrainSkirt', () => {
  it('leaves a hole where the patch is', () => {
    const skirt = buildTerrainSkirt(ground, 1_000, [0.4, 0.4, 0.3]);
    expect(skirt.indices.length).toBeGreaterThan(0);
    for (let i = 0; i < skirt.indices.length; i += 3) {
      let cx = 0;
      let cz = 0;
      for (let k = 0; k < 3; k++) {
        const v = skirt.indices[i + k] ?? 0;
        cx += (skirt.positions[v * 3] ?? 0) / 3;
        cz += (skirt.positions[v * 3 + 2] ?? 0) / 3;
      }
      expect(Math.max(Math.abs(cx), Math.abs(cz))).toBeGreaterThan(ground.halfMm - 1e-3);
    }
  });
});

describe('rewriteTerrain', () => {
  it('writes a changed box again just as a whole new build would (M7-02)', () => {
    const side = GardenGround.side(GARDEN_PATCH);
    const raise = SurfaceRaise.flat(side);
    const raised = new GardenGround(GARDEN_PATCH, raise);
    const drawn = buildTerrainMesh(raised);
    // The mound grows by a few samples.
    const k = 52 + 47 * side;
    for (const at of [k, k + 1, k + side]) raise.heights[at] = 1.5;
    raise.touch();
    const box = { i0: 50, j0: 45, i1: 55, j1: 50 };
    rewriteTerrain(raised, drawn, box);
    expect(drawn).toEqual(buildTerrainMesh(raised));
  });
});
