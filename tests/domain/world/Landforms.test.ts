import { FOREST } from '@content/blueprints/forest';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { GardenGround } from '@domain/world/GardenGround';
import { landformHeight } from '@domain/world/Landforms';
import { SurfaceNav } from '@domain/world/SurfaceNav';
import { describe, expect, it } from 'vitest';

const { landforms, entrance, midden } = FOREST;
const ground = new GardenGround(FOREST);

describe('the clearing’s landforms', () => {
  it('leave the entrance, the mound, the midden and the strip over the nest as they were', () => {
    const half = (NEST_SLICE.widthVoxels * NEST_SLICE.voxelMm) / 2;
    const deep = NEST_SLICE.thicknessVoxels * NEST_SLICE.voxelMm;
    for (let x = entrance.x - half; x <= entrance.x + half; x += 5) {
      for (let dz = -deep; dz <= deep; dz += 4) {
        expect(landformHeight(landforms, x, entrance.z + dz)).toBeCloseTo(0, 6);
      }
    }
    for (let angle = 0; angle < 6.3; angle += 0.2) {
      const at = (o: { x: number; z: number }, r: number) =>
        landformHeight(landforms, o.x + Math.cos(angle) * r, o.z + Math.sin(angle) * r);
      expect(at(entrance, 60)).toBeCloseTo(0, 6);
      expect(at(midden, midden.radiusMm)).toBeCloseTo(0, 6);
    }
  });

  it('are real: centimetres of hill and ditch', () => {
    let low = 0;
    let high = 0;
    for (let x = -250; x <= 250; x += 5) {
      for (let z = -250; z <= 250; z += 5) {
        const h = landformHeight(landforms, x, z);
        low = Math.min(low, h);
        high = Math.max(high, h);
      }
    }
    expect(high).toBeGreaterThan(15);
    expect(low).toBeLessThan(-15);
    expect(low).toBeGreaterThan(-40);
  });

  it('are level at the ground’s edge, where the 20 m forest begins', () => {
    const edge = ground.halfMm;
    for (let t = -edge; t <= edge; t += 20) {
      for (const [x, z] of [
        [edge, t],
        [-edge, t],
        [t, edge],
        [t, -edge],
      ] as const) {
        expect(landformHeight(landforms, x, z)).toBeCloseTo(0, 6);
      }
    }
  });

  it('let the ants walk through the gully', () => {
    const nav = new SurfaceNav(ground.terrain, 5, ground.obstacles, 2);
    const { points } = landforms.gullies[0] ?? { points: [] };
    // Its end lies in the pool (M9-01e).
    for (let k = 0; k < points.length - 2; k += 2) {
      expect(nav.isWalkable(nav.cellAt(points[k] ?? 0, points[k + 1] ?? 0))).toBe(true);
    }
  });
});
