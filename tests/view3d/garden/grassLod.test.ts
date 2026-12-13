import {
  GRASS_DENSITY_PER_DM2,
  GRASS_LEVELS,
  grassFade,
  grassKeep,
  grassWidthBoost,
  isGrassLevel,
} from '@view3d/garden/grassLod';
import { describe, expect, it } from 'vitest';

describe('grass density', () => {
  it('rises with the level, and off is none', () => {
    const densities = GRASS_LEVELS.map((level) => GRASS_DENSITY_PER_DM2[level]);
    expect(densities[0]).toBe(0);
    for (let i = 1; i < densities.length; i++) {
      expect(densities[i]).toBeGreaterThan(densities[i - 1] ?? 0);
    }
  });

  it('recognises the level names only', () => {
    expect(isGrassLevel('medium')).toBe(true);
    expect(isGrassLevel('jungle')).toBe(false);
    expect(isGrassLevel(null)).toBe(false);
  });
});

describe('grass thinning', () => {
  it('keeps every tuft nearby and fewer far away, never below a floor', () => {
    expect(grassKeep(0)).toBe(1);
    expect(grassKeep(500)).toBe(1);
    const keeps = [800, 1_200, 2_000, 10_000].map(grassKeep);
    for (let i = 1; i < keeps.length; i++) {
      expect(keeps[i]).toBeLessThanOrEqual(keeps[i - 1] ?? 1);
    }
    expect(keeps[0]).toBeLessThan(1);
    expect(keeps[3]).toBeGreaterThan(0.2);
  });

  it('shrinks the tufts near the cut-off instead of popping them', () => {
    expect(grassFade(0.2, 0.6)).toBe(1);
    expect(grassFade(0.7, 0.6)).toBe(0);
    const edge = grassFade(0.58, 0.6);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(1);
  });

  it('widens the surviving tufts, within a limit', () => {
    expect(grassWidthBoost(1)).toBe(1);
    expect(grassWidthBoost(0.5)).toBeGreaterThan(1);
    expect(grassWidthBoost(0.01)).toBeLessThanOrEqual(1.6);
  });
});
