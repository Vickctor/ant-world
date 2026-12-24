import { digCommandHandlers } from '@domain/nest/digCommandHandlers';
import { NestDigging, NO_DIGGING } from '@domain/nest/NestDigging';
import type { CommandOf } from '@domain/sim/Command';
import type { SimState } from '@domain/sim/SimState';
import { EntranceMound } from '@domain/world/EntranceMound';
import { SurfaceRaise } from '@domain/world/SurfaceRaise';
import { SurfaceTerrain } from '@domain/world/SurfaceTerrain';
import { describe, expect, it } from 'vitest';
import { carvedGrid } from '../../support/soilFixtures';

const RULES = { maxMarks: 2, maxAreaVoxels: 20, roofVoxels: 3 };
const handlers = digCommandHandlers(RULES);

function stateWith(digging: NestDigging | null): SimState {
  return { nest: carvedGrid(20, 12, 2, () => false), digging } as unknown as SimState;
}

const mark = (x0: number, y0: number, x1: number, y1: number): CommandOf<'MarkDig'> => ({
  type: 'MarkDig',
  x0,
  y0,
  x1,
  y1,
});

describe('digCommandHandlers', () => {
  it('takes a mark inside the nest under its roof, corners in any order', () => {
    const digging = new NestDigging(NO_DIGGING);
    const state = stateWith(digging);
    const events = { emit: () => {} };
    expect(handlers.MarkDig.validate(state, mark(5, 6, 2, 4))).toBeNull();
    handlers.MarkDig.apply(state, mark(5, 6, 2, 4), events);
    expect(digging.marks).toEqual([{ id: 1, x0: 2, y0: 4, x1: 5, y1: 6, purpose: null }]);
  });

  it('refuses a mark outside the nest, through the roof, too big, or one too many', () => {
    const digging = new NestDigging(NO_DIGGING);
    const state = stateWith(digging);
    expect(handlers.MarkDig.validate(state, mark(-1, 0, 2, 2))).toBe('outside-nest');
    expect(handlers.MarkDig.validate(state, mark(0, 0, 20, 2))).toBe('outside-nest');
    // Twelve rows, three of roof: row 8 is the highest one may dig.
    expect(handlers.MarkDig.validate(state, mark(0, 6, 1, 8))).toBeNull();
    expect(handlers.MarkDig.validate(state, mark(0, 6, 1, 9))).toBe('outside-nest');
    expect(handlers.MarkDig.validate(state, mark(0, 0, 4, 4))).toBe('invalid-value');
    expect(handlers.MarkDig.validate(state, mark(0, 0.5, 1, 1))).toBe('invalid-value');
    digging.add(0, 0, 1, 1);
    digging.add(2, 0, 3, 1);
    expect(handlers.MarkDig.validate(state, mark(4, 0, 5, 1))).toBe('too-many');
    expect(handlers.MarkDig.validate(stateWith(null), mark(4, 0, 5, 1))).toBe('no-change');
  });

  it('takes a mark away by its id', () => {
    const digging = new NestDigging(NO_DIGGING);
    const state = stateWith(digging);
    const { id } = digging.add(0, 0, 1, 1);
    expect(handlers.ClearDigMark.validate(state, { type: 'ClearDigMark', markId: 9 })).toBe(
      'not-found',
    );
    expect(handlers.ClearDigMark.validate(state, { type: 'ClearDigMark', markId: id })).toBeNull();
    handlers.ClearDigMark.apply(state, { type: 'ClearDigMark', markId: id }, { emit: () => {} });
    expect(digging.marks).toEqual([]);
  });

  it('drops debug soil round the entrance, counted with the mound, only while digging', () => {
    const raise = SurfaceRaise.flat(21, 50);
    const terrain = new SurfaceTerrain(20, 5, new Float32Array(21 * 21), raise);
    const entrance = { x: 0, z: 0 };
    const rules = { reposeSlope: 0.75, clearRadiusMm: 6, settleSteps: 256, reachMm: 150 };
    const mound = new EntranceMound(terrain, entrance, rules);
    const drop = { mound, pelletMm3: 0.5, entrance, ringMm: [7, 14] as const };
    const soil = digCommandHandlers(RULES, drop);
    const add = (pellets: number): CommandOf<'DebugAddSoil'> => ({ type: 'DebugAddSoil', pellets });
    expect(soil.DebugAddSoil.validate(stateWith(null), add(10))).toBe('not-found');
    expect(handlers.DebugAddSoil.validate(stateWith(new NestDigging(NO_DIGGING)), add(10))).toBe(
      'not-found',
    );
    const digging = new NestDigging(NO_DIGGING);
    const state = stateWith(digging);
    expect(soil.DebugAddSoil.validate(state, add(0))).toBe('invalid-value');
    expect(soil.DebugAddSoil.validate(state, add(1.5))).toBe('invalid-value');
    expect(soil.DebugAddSoil.validate(state, add(10))).toBeNull();
    soil.DebugAddSoil.apply(state, add(40), { emit: () => {} });
    expect(digging.moundMm3).toBeCloseTo(20, 6);
    let mm = 0;
    for (const h of raise.heights) mm += h;
    expect(mm * 25).toBeCloseTo(20, 4);
    expect(raise.recentCount).toBe(40);
  });
});
