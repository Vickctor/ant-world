import { V10_TO_V11 } from '@infrastructure/persistence/migrations/v10ToV11';
import { describe, expect, it } from 'vitest';

describe('V10_TO_V11', () => {
  it('gives the colony no young yet', () => {
    const colony = { nextAntId: 3, ants: [] };
    const game = { time: {}, world: { nest: null, colony } };
    expect(V10_TO_V11.migrate(game)).toEqual({
      time: {},
      world: { nest: null, colony: { ...colony, brood: null } },
    });
    // The old data is not changed in place.
    expect(colony).not.toHaveProperty('brood');
  });

  it('leaves a game without a colony, and data it cannot read, as they are', () => {
    const game = { world: { colony: null } };
    expect(V10_TO_V11.migrate(game)).toBe(game);
    expect(V10_TO_V11.migrate(10)).toBe(10);
    expect(V10_TO_V11.migrate({ world: null })).toEqual({ world: null });
  });
});
