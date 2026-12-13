import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { Command } from '@domain/sim/Command';
import { AIR } from '@domain/soil/SoilMaterial';
import { soilCommandHandlers } from '@domain/soil/soilCommandHandlers';
import { describe, expect, it } from 'vitest';
import { carvedGrid, LOAM, MATERIALS, starterNest } from '../../support/soilFixtures';
import { createState } from '../../support/testSimulation';

const { DebugDig } = soilCommandHandlers(MATERIALS);

function dig(x: number, y: number, fill = false): Extract<Command, { type: 'DebugDig' }> {
  return { type: 'DebugDig', x, y, radius: 2, depth: 3, fill };
}

describe('DebugDig', () => {
  it('is refused without a nest and outside it', () => {
    expect(DebugDig.validate(createState(), dig(5, 5))).toBe('invalid-value');
    const state = { ...createState(), nest: carvedGrid(10, 10, 6, () => false) };
    expect(DebugDig.validate(state, dig(5, 5))).toBeNull();
    expect(DebugDig.validate(state, dig(10, 5))).toBe('invalid-value');
    expect(DebugDig.validate(state, { ...dig(5, 5), radius: 40 })).toBe('invalid-value');
    expect(DebugDig.validate(state, { ...dig(5, 5), depth: 6 })).toBe('invalid-value');
    expect(DebugDig.validate(state, { ...dig(5, 5), x: 2.5 })).toBe('invalid-value');
  });

  it('digs a disc from the cut face back to the given depth, and fills it again', () => {
    const grid = carvedGrid(10, 10, 6, () => false);
    const state = { ...createState(), nest: grid };
    DebugDig.apply(state, dig(5, 5));
    expect(grid.material(grid.index(5, 5, 5))).toBe(AIR);
    expect(grid.material(grid.index(5, 5, 3))).toBe(AIR);
    expect(grid.material(grid.index(5, 5, 2))).toBe(LOAM);
    expect(grid.material(grid.index(7, 5, 5))).toBe(AIR);
    expect(grid.material(grid.index(8, 5, 5))).toBe(LOAM);
    expect(grid.version).toBe(13 * 3);

    DebugDig.apply(state, dig(5, 5, true));
    expect(grid.material(grid.index(5, 5, 5))).toBe(LOAM);
    expect(grid.version).toBe(2 * 13 * 3);
  });

  it('leaves stone in place', () => {
    const grid = starterNest();
    const stone = MATERIALS.idOf('stone');
    const [cx, cy] = NEST_SLICE.stones[0]?.centre ?? [0, 0];
    const y = grid.sy - 1 - cy;
    const state = { ...createState(), nest: grid };
    const before = grid.material(grid.index(cx, y, 2));
    DebugDig.apply(state, { ...dig(cx, y), depth: 5 });
    expect(before).toBe(stone);
    expect(grid.material(grid.index(cx, y, 2))).toBe(stone);
  });
});
