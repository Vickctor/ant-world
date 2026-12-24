import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import { LoneAnts } from '@domain/spider/LoneAnts';
import type { Squads } from '@domain/squad/Squads';
import type { Trails } from '@domain/trail/Trails';
import { REGION_SURFACE } from '@domain/world/Region';
import { describe, expect, it } from 'vitest';

/** The ants the spider may go for (MS-11), and at the open entrance (MS-07, ADR-0073). */
const ENTRANCE = { x: 0, z: 0 };
const CLEAR_MM = 45;
const BALANCE = { sightMm: 200, company: { radiusMm: 14, ants: 2 } };

/** Workers in the garden at (x, z) each. */
function labor(at: readonly (readonly [number, number])[]): ColonyLabor {
  return {
    agents: {
      count: at.length,
      ants: at.map(() => ({ caste: 'worker' })),
      ids: at.map((_, i) => i + 1),
    },
    moves: {
      region: at.map(() => REGION_SURFACE),
      position(i: number, out: Float32Array) {
        out[0] = at[i]?.[0] ?? 0;
        out[1] = 0;
        out[2] = at[i]?.[1] ?? 0;
      },
    },
  } as unknown as ColonyLabor;
}

const NO_SQUADS = { isHurt: () => false, guards: null } as unknown as Squads;
const GUARDED = { isHurt: () => false, guards: { covers: () => true } } as unknown as Squads;

describe('LoneAnts', () => {
  it('leaves the ants at the entrance alone while it is shut, or guarded', () => {
    const crowd: [number, number][] = [
      [10, 0],
      [12, 2],
      [8, -3],
      [11, 4],
    ];
    const lone = new LoneAnts(labor(crowd), ENTRANCE, CLEAR_MM, BALANCE);
    expect(lone.nearest(60, 0, NO_SQUADS, false)).toBe(-1);
    expect(lone.nearest(60, 0, GUARDED, false)).toBe(-1);
  });

  it('lies in wait at an open, unguarded entrance: company does not help there', () => {
    const crowd: [number, number][] = [
      [10, 0],
      [12, 2],
      [8, -3],
      [11, 4],
    ];
    const lone = new LoneAnts(labor(crowd), ENTRANCE, CLEAR_MM, BALANCE);
    expect(lone.nearest(60, 0, NO_SQUADS, true)).toBeGreaterThanOrEqual(0);
    expect(lone.x).toBeGreaterThan(5);
  });

  it('cannot get at an ant under the roof of a covered trail (M8-02)', () => {
    const lone = new LoneAnts(labor([[90, 0]]), ENTRANCE, CLEAR_MM, BALANCE);
    const roofed = (x: number) => ({ hides: (at: number) => at === x }) as unknown as Trails;
    expect(lone.nearest(60, 0, NO_SQUADS, false, roofed(90))).toBe(-1);
    expect(lone.nearest(60, 0, NO_SQUADS, false, roofed(10))).toBe(0);
  });

  it('still needs a lone ant away from the entrance', () => {
    const far: [number, number][] = [
      [120, 0],
      [122, 2],
      [118, -3],
      [121, -1],
      [160, 80],
    ];
    const lone = new LoneAnts(labor(far), ENTRANCE, CLEAR_MM, BALANCE);
    expect(lone.nearest(150, 60, NO_SQUADS, true)).toBe(4);
    expect(lone.nearest(110, 0, NO_SQUADS, true)).toBe(4);
  });
});
