import { V4_TO_V5 } from '@infrastructure/persistence/migrations/v4ToV5';
import { describe, expect, it } from 'vitest';

describe('V4_TO_V5', () => {
  it('keeps the food whole and starts the colony without work', () => {
    const item = { id: 8, kind: 'biscuit', sugarMg: 2 };
    const game = {
      time: {},
      world: { nest: null, colony: null, food: { lastSlot: 3, items: [item] } },
    };
    expect(V4_TO_V5.migrate(game)).toEqual({
      time: {},
      world: {
        nest: null,
        colony: null,
        food: { lastSlot: 3, items: [{ ...item, takenMg: 0 }] },
        labor: null,
      },
    });
    // The old data is not changed in place.
    expect(item).toEqual({ id: 8, kind: 'biscuit', sugarMg: 2 });
  });

  it('gives a game without a garden no work either', () => {
    expect(V4_TO_V5.migrate({ world: { food: null } })).toEqual({
      world: { food: null, labor: null },
    });
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V4_TO_V5.migrate(7)).toBe(7);
    const noWorld = { time: {}, world: 'x' };
    expect(V4_TO_V5.migrate(noWorld)).toBe(noWorld);
    expect(V4_TO_V5.migrate({ world: { food: { items: [5] } } })).toEqual({
      world: { food: { items: [5] }, labor: null },
    });
  });
});
