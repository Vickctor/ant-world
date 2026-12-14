import { V8_TO_V9 } from '@infrastructure/persistence/migrations/v8ToV9';
import { describe, expect, it } from 'vitest';

describe('V8_TO_V9', () => {
  it('starts clean: no waste, none carried, no cleaning trips; cleaning gets a fifth of the work', () => {
    const world = {
      nest: null,
      colony: { ants: [], stores: { sugar: 3, protein: 2, water: 1 } },
      labor: {
        trips: { haul: { meanMs: 5, count: 1 }, tendAphids: { meanMs: 7, count: 2 } },
        ants: [
          { id: 1, load: { kind: 'insect', sugarMg: 0, proteinMg: 0.2, waterMg: 0 } },
          { id: 2, load: null },
        ],
      },
    };
    const game = { time: {}, world, directives: { workShares: { forage: 70, tend: 30 } } };
    expect(V8_TO_V9.migrate(game)).toEqual({
      time: {},
      directives: { workShares: { forage: 56, tend: 24, clean: 20 } },
      world: {
        ...world,
        colony: { ...world.colony, waste: null },
        labor: {
          trips: { ...world.labor.trips, cleanNest: { meanMs: 0, count: 0 } },
          ants: [
            {
              id: 1,
              load: { kind: 'insect', sugarMg: 0, proteinMg: 0.2, waterMg: 0, wasteMg: 0 },
            },
            { id: 2, load: null },
          ],
        },
      },
    });
    // The old data is not changed in place.
    expect(world.colony).not.toHaveProperty('waste');
    expect(world.labor.ants[0]?.load).not.toHaveProperty('wasteMg');
  });

  it('keeps the old proportion in whole percent, and an even split of nothing', () => {
    const split = (forage: number, tend: number) =>
      (
        V8_TO_V9.migrate({ world: {}, directives: { workShares: { forage, tend } } }) as {
          directives: { workShares: unknown };
        }
      ).directives.workShares;
    expect(split(65, 35)).toEqual({ forage: 52, tend: 28, clean: 20 });
    expect(split(100, 0)).toEqual({ forage: 80, tend: 0, clean: 20 });
    expect(split(33, 67)).toEqual({ forage: 26, tend: 54, clean: 20 });
    expect(split(0, 0)).toEqual({ forage: 80, tend: 0, clean: 20 });
  });

  it('keeps a game without a colony, work or directives as it is', () => {
    const game = { world: { colony: null, labor: null }, directives: null };
    expect(V8_TO_V9.migrate(game)).toEqual(game);
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V8_TO_V9.migrate(9)).toBe(9);
    const noWorld = { world: 'x' };
    expect(V8_TO_V9.migrate(noWorld)).toBe(noWorld);
  });
});
