import { buildGrassTuft, GRASS_TUFT_HEIGHT_MM, trianglesPerBlade } from '@view3d/garden/grassTuft';
import { describe, expect, it } from 'vitest';

describe('buildGrassTuft', () => {
  const tuft = buildGrassTuft(7);

  it('has five triangles per blade and matching attribute lengths', () => {
    expect(trianglesPerBlade('near')).toBe(5);
    const vertices = 7 * 5 * 3;
    expect(tuft.positions.length).toBe(vertices * 3);
    expect(tuft.normals.length).toBe(vertices * 3);
    expect(tuft.bladeT.length).toBe(vertices);
    expect(tuft.bladeU.length).toBe(vertices);
  });

  it('stands on the ground and stays within its nominal height', () => {
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (let i = 1; i < tuft.positions.length; i += 3) {
      minY = Math.min(minY, tuft.positions[i] ?? 0);
      maxY = Math.max(maxY, tuft.positions[i] ?? 0);
    }
    // Its foot is a little below the ground: no cut end shows from an ant's eye.
    expect(minY).toBeLessThan(-1);
    expect(minY).toBeGreaterThan(-4);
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

  it('is simpler far away, over the same ground', () => {
    const far = buildGrassTuft(7, 'far');
    expect(far.positions.length).toBe((tuft.positions.length * 3) / 5);
    const reach = (of: ArrayLike<number>) => Math.max(...Array.from(of, Math.abs));
    expect(reach(far.positions)).toBeCloseTo(reach(tuft.positions), 3);
  });

  it('is deterministic', () => {
    expect(buildGrassTuft(7)).toEqual(tuft);
  });
});
