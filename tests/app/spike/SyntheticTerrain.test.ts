import { SyntheticTerrain } from '@app/spike/SyntheticTerrain';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';
import { SeededRng } from '@domain/core/SeededRng';
import { describe, expect, it } from 'vitest';

const LAYOUT = { ...GARDEN_PATCH, cellMm: 10 };

function terrain(seed = 1): SyntheticTerrain {
  return new SyntheticTerrain(LAYOUT, new SeededRng(seed));
}

describe('SyntheticTerrain', () => {
  const ground = terrain();
  const mesh = ground.buildMesh();

  it('builds a grid of two triangles per cell over the patch', () => {
    const side = ground.cells + 1;
    expect(mesh.positions.length).toBe(side * side * 3);
    expect(mesh.colors.length).toBe(side * side * 4);
    expect(mesh.indices.length).toBe(ground.cells * ground.cells * 6);
  });

  it('answers heightAt exactly as the mesh is drawn', () => {
    for (let v = 0; v < mesh.positions.length / 3; v += 37) {
      const x = mesh.positions[v * 3] ?? 0;
      const z = mesh.positions[v * 3 + 2] ?? 0;
      expect(ground.heightAt(x, z)).toBeCloseTo(mesh.positions[v * 3 + 1] ?? 0, 4);
    }
    // Inside a triangle the height is the plane through its corners.
    const c = ground.cellMm;
    const x0 = -ground.halfMm + 20 * c;
    const z0 = -ground.halfMm + 20 * c;
    const a = ground.heightAt(x0, z0);
    const b = ground.heightAt(x0 + c, z0);
    const d = ground.heightAt(x0 + c, z0 + c);
    expect(ground.heightAt(x0 + 0.75 * c, z0 + 0.25 * c)).toBeCloseTo(
      a + (b - a) * 0.75 + (d - b) * 0.25,
      4,
    );
  });

  it('is flat at the patch edge and beyond, so the skirt meets it', () => {
    const half = ground.halfMm;
    for (const t of [-1, -0.5, 0, 0.5, 1]) {
      expect(ground.heightAt(half, t * half)).toBeCloseTo(0, 3);
      expect(ground.heightAt(t * half, -half)).toBeCloseTo(0, 3);
    }
    expect(ground.heightAt(half + 50, 0)).toBe(0);
  });

  it('digs a hole at the entrance inside a raised mound', () => {
    const [ex, ez] = GARDEN_PATCH.entranceMm;
    expect(ground.heightAt(ex, ez)).toBeLessThan(ground.heightAt(ex + 15, ez));
    expect(ground.mound(ex, ez)).toBe(1);
    expect(ground.mound(ex + 150, ez)).toBeLessThan(0.01);
  });

  it('has a lawn on the far side and bare soil in front', () => {
    expect(ground.lawn(0, -200)).toBeGreaterThan(0.9);
    expect(ground.lawn(0, 200)).toBeLessThan(0.1);
  });

  it('gives unit normals that lean away from the slope', () => {
    const n = new Float32Array(3);
    ground.normalAt(10, 10, n);
    expect(Math.hypot(n[0] ?? 0, n[1] ?? 0, n[2] ?? 0)).toBeCloseTo(1, 5);
    const [ex, ez] = GARDEN_PATCH.entranceMm;
    // On the outer slope of the mound, the normal points away from the entrance.
    ground.normalAt(ex + 22, ez, n);
    expect(n[0]).toBeGreaterThan(0);
  });

  it('leaves a hole in the skirt where the patch is', () => {
    const skirt = ground.buildSkirt(1_000, [0.4, 0.4, 0.3]);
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

  it('is deterministic per seed', () => {
    expect(terrain(1).buildMesh()).toEqual(mesh);
    expect(terrain(2).buildMesh().positions).not.toEqual(mesh.positions);
  });
});
