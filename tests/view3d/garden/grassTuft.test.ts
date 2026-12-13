import {
  buildGrassTuft,
  GRASS_TRIANGLES_PER_BLADE,
  GRASS_TUFT_HEIGHT_MM,
} from '@view3d/garden/grassTuft';
import { describe, expect, it } from 'vitest';

describe('buildGrassTuft', () => {
  const tuft = buildGrassTuft(7);

  it('has three triangles per blade and matching attribute lengths', () => {
    const vertices = 7 * GRASS_TRIANGLES_PER_BLADE * 3;
    expect(tuft.positions.length).toBe(vertices * 3);
    expect(tuft.normals.length).toBe(vertices * 3);
    expect(tuft.bladeT.length).toBe(vertices);
  });

  it('stands on the ground and stays within its nominal height', () => {
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (let i = 1; i < tuft.positions.length; i += 3) {
      minY = Math.min(minY, tuft.positions[i] ?? 0);
      maxY = Math.max(maxY, tuft.positions[i] ?? 0);
    }
    expect(minY).toBeCloseTo(0, 6);
    expect(maxY).toBeLessThanOrEqual(GRASS_TUFT_HEIGHT_MM);
    expect(maxY).toBeGreaterThan(GRASS_TUFT_HEIGHT_MM * 0.5);
  });

  it('marks blade bases 0 and tips 1, with unit upward-leaning normals', () => {
    expect(Math.min(...tuft.bladeT)).toBe(0);
    expect(Math.max(...tuft.bladeT)).toBe(1);
    for (let i = 0; i < tuft.normals.length; i += 3) {
      const n = [tuft.normals[i] ?? 0, tuft.normals[i + 1] ?? 0, tuft.normals[i + 2] ?? 0];
      expect(Math.hypot(...n)).toBeCloseTo(1, 2);
      expect(n[1]).toBeGreaterThan(0.5);
    }
  });

  it('is deterministic', () => {
    expect(buildGrassTuft(7)).toEqual(tuft);
  });
});
