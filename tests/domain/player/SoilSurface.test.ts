import { SoilSurface } from '@domain/player/SoilSurface';
import { VoxelGrid } from '@domain/soil/VoxelGrid';
import { describe, expect, it } from 'vitest';

/** 20 × 20 × 6 voxels of 2 mm, soil up to y = 20 mm (or as `solid` says), open above. */
function soil(solid = (_x: number, y: number) => y < 10) {
  const data = new Uint8Array(20 * 20 * 6);
  for (let k = 0; k < data.length; k++) {
    data[k] = solid(k % 20, Math.floor(k / 20) % 20) ? 2 : 0;
  }
  return new SoilSurface(new VoxelGrid({ sx: 20, sy: 20, sz: 6, voxelMm: 2 }, data, 2));
}

describe('SoilSurface', () => {
  it('stands on a flat floor where the mesh draws it', () => {
    const frame = Float32Array.of(20, 20.9, 6, 0, 0, 0);
    expect(soil().settle(frame)).toBe(true);
    expect(frame[1]).toBeCloseTo(20, 0);
    expect([...frame.slice(3)].map((v) => Math.round(v * 1e3) / 1e3 + 0)).toEqual([0, 1, 0]);
  });

  it('is closed at the cut face for the ant inside', () => {
    const frame = Float32Array.of(20, 30, 11.6, 0, 0, 0);
    expect(soil().settle(frame)).toBe(true);
    expect(frame[2]).toBeCloseTo(12, 0);
    expect(frame[5]).toBeCloseTo(-1);
  });

  it('knows no way out deep in the soil or out in the open', () => {
    expect(soil().settle(Float32Array.of(20, 6, 6, 0, 0, 0))).toBe(false);
    expect(soil().settle(Float32Array.of(20, 34, 5, 0, 0, 0))).toBe(false);
  });
});
