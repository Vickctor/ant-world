import { V7_TO_V8 } from '@infrastructure/persistence/migrations/v7ToV8';
import { describe, expect, it } from 'vitest';

describe('V7_TO_V8', () => {
  it('adds no weather, no moisture, no water in the food or the crops, and leaves the water store open', () => {
    const world = {
      nest: null,
      colony: { ants: [], stores: { sugar: 3, protein: 2 } },
      food: { lastSlot: 4, items: [{ id: 1, kind: 'honeydew', sugarMg: 1 }] },
      labor: {
        ants: [
          { id: 1, load: { sugarMg: 1, proteinMg: 0 } },
          { id: 2, load: null },
        ],
      },
      aphids: null,
      marks: null,
    };
    const game = { time: {}, world, directives: null };
    expect(V7_TO_V8.migrate(game)).toEqual({
      time: {},
      directives: null,
      world: {
        ...world,
        colony: { ants: [], stores: { sugar: 3, protein: 2, water: null } },
        food: { lastSlot: 4, items: [{ id: 1, kind: 'honeydew', sugarMg: 1, waterMg: 0 }] },
        labor: {
          ants: [
            { id: 1, load: { sugarMg: 1, proteinMg: 0, waterMg: 0 } },
            { id: 2, load: null },
          ],
        },
        weather: null,
        moisture: null,
      },
    });
    // The old data is not changed in place.
    expect(world.colony.stores).toEqual({ sugar: 3, protein: 2 });
    expect(world.labor.ants[0]?.load).toEqual({ sugarMg: 1, proteinMg: 0 });
  });

  it('keeps a colony without stores, and a world without food or work, as they are', () => {
    const world = { colony: { stores: null }, food: null, labor: null };
    expect(V7_TO_V8.migrate({ world })).toEqual({
      world: { ...world, weather: null, moisture: null },
    });
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V7_TO_V8.migrate(8)).toBe(8);
    const noWorld = { world: 'x' };
    expect(V7_TO_V8.migrate(noWorld)).toBe(noWorld);
  });
});
