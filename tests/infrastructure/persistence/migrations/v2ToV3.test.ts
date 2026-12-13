import { V2_TO_V3 } from '@infrastructure/persistence/migrations/v2ToV3';
import { describe, expect, it } from 'vitest';

describe('V2_TO_V3', () => {
  it('gives a saved colony empty stores to be filled with the starting reserve', () => {
    const colony = { nextAntId: 3, ants: [] };
    const game = { time: {}, world: { nest: null, colony } };
    expect(V2_TO_V3.migrate(game)).toEqual({
      time: {},
      world: { nest: null, colony: { nextAntId: 3, ants: [], stores: null } },
    });
    // The old data is not changed in place.
    expect(colony).toEqual({ nextAntId: 3, ants: [] });
  });

  it('leaves a game without a colony, and data it cannot read, to the schema check', () => {
    const game = { world: { nest: null, colony: null } };
    expect(V2_TO_V3.migrate(game)).toBe(game);
    expect(V2_TO_V3.migrate(7)).toBe(7);
    expect(V2_TO_V3.migrate({ world: 'x' })).toEqual({ world: 'x' });
  });
});
