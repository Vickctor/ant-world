import { V9_TO_V10 } from '@infrastructure/persistence/migrations/v9ToV10';
import { describe, expect, it } from 'vitest';

describe('V9_TO_V10', () => {
  it('gives the game no day: the ants follow the real time of day', () => {
    const world = { nest: null, weather: { kind: 'clear' } };
    const game = { time: {}, world };
    expect(V9_TO_V10.migrate(game)).toEqual({ time: {}, world: { ...world, day: null } });
    // The old data is not changed in place.
    expect(world).not.toHaveProperty('day');
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V9_TO_V10.migrate(9)).toBe(9);
    expect(V9_TO_V10.migrate({ world: null })).toEqual({ world: null });
  });
});
