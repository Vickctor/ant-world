import { V5_TO_V6 } from '@infrastructure/persistence/migrations/v5ToV6';
import { describe, expect, it } from 'vitest';

describe('V5_TO_V6', () => {
  it('adds no aphids and an empty record of tending trips', () => {
    const haul = { meanMs: 50_000, count: 4 };
    const labor = { nextJobId: 3, jobs: [], trips: { haul }, ants: [] };
    const game = { time: {}, world: { nest: null, food: null, labor } };
    expect(V5_TO_V6.migrate(game)).toEqual({
      time: {},
      world: {
        nest: null,
        food: null,
        labor: { ...labor, trips: { haul, tendAphids: { meanMs: 0, count: 0 } } },
        aphids: null,
      },
    });
    // The old data is not changed in place.
    expect(labor.trips).toEqual({ haul });
  });

  it('leaves a game without work without work', () => {
    expect(V5_TO_V6.migrate({ world: { labor: null } })).toEqual({
      world: { labor: null, aphids: null },
    });
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V5_TO_V6.migrate(7)).toBe(7);
    const noWorld = { world: 'x' };
    expect(V5_TO_V6.migrate(noWorld)).toBe(noWorld);
    expect(V5_TO_V6.migrate({ world: { labor: { trips: 5 } } })).toEqual({
      world: { labor: { trips: 5 }, aphids: null },
    });
  });
});
