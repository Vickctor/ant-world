import { V6_TO_V7 } from '@infrastructure/persistence/migrations/v6ToV7';
import { describe, expect, it } from 'vitest';

describe('V6_TO_V7', () => {
  it('adds no marks and no directives: the game gets the even split when it loads', () => {
    const world = { nest: null, food: null, labor: null, aphids: null };
    const game = { time: {}, world };
    expect(V6_TO_V7.migrate(game)).toEqual({
      time: {},
      world: { ...world, marks: null },
      directives: null,
    });
    // The old data is not changed in place.
    expect(world).toEqual({ nest: null, food: null, labor: null, aphids: null });
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V6_TO_V7.migrate(7)).toBe(7);
    const noWorld = { world: 'x' };
    expect(V6_TO_V7.migrate(noWorld)).toBe(noWorld);
  });
});
