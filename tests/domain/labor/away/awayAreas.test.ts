import { AwayRoster } from '@domain/labor/away/AwayRoster';
import type { AwayStep } from '@domain/labor/away/AwayStep';
import { UNSKILLED } from '@domain/projects/antSkills';
import { describe, expect, it } from 'vitest';

const parts = {
  balance: { distanceScaleMm: 100, gatherBoost: 2, detour: 1.2 },
} as unknown as ConstructorParameters<typeof AwayRoster>[0];
const step = {
  trails: null,
  colony: { projects: { skills: UNSKILLED } },
} as unknown as AwayStep;
const places = { entrance: { x: 10, z: 0 }, plants: [], midden: null };

describe('a way among ferns while away (M7-04)', () => {
  it('is as much longer as the ferns slow the ants, from the entrance on', () => {
    const plain = new AwayRoster({ ...parts, places });
    const ferny = new AwayRoster({
      ...parts,
      places: {
        ...places,
        areas: { slowness: (ax, _az, bx) => (ax === 10 && bx === 310 ? 1.3 : 1) },
      },
    });
    expect(plain.reach({ x: 310, z: 0 }, step)).toBe(300);
    expect(ferny.reach({ x: 310, z: 0 }, step)).toBeCloseTo(390, 9);
    // Which food they like best goes by the real distance, live and away alike.
    expect(ferny.distance({ x: 310, z: 0 })).toBe(300);
  });
});
