import { looseSoil } from '@app/looseSoil';
import { FOREST } from '@content/blueprints/forest';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

describe('looseSoil (MV-04)', () => {
  const ground = new GardenGround(FOREST);
  const isLoose = looseSoil(ground);

  it('finds enough bare soil round the nest for the antlions', () => {
    const { x: ex, z: ez } = FOREST.entrance;
    let [free, tried] = [0, 0];
    for (let turn = 0; turn < 360; turn += 5) {
      for (let out = 110; out <= 330; out += 20) {
        tried++;
        const a = (turn * Math.PI) / 180;
        if (isLoose(ex + Math.cos(a) * out, ez + Math.sin(a) * out)) free++;
      }
    }
    // At 2% the 200 tries away from the ways find a place 98 times in 100.
    expect(free / tried).toBeGreaterThan(0.02);
  });

  it('does not dig in the nest mound, by a trunk, under a leaf or beyond the ground', () => {
    expect(isLoose(FOREST.entrance.x, FOREST.entrance.z)).toBe(false);
    for (const { x, z, radiusMm } of ground.forest?.trunks ?? []) {
      expect(isLoose(x + radiusMm + 20, z)).toBe(false);
    }
    for (const { x, z } of FOREST.leaves) expect(isLoose(x, z)).toBe(false);
    expect(isLoose(ground.halfMm, 0)).toBe(false);
  });
});
