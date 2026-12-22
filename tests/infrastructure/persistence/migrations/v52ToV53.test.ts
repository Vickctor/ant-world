import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V52_TO_V53 } from '@infrastructure/persistence/migrations/v52ToV53';
import { describe, expect, it } from 'vitest';

describe('V52_TO_V53', () => {
  it('is the step from version 52 to 53, and the last of the chain', () => {
    expect([V52_TO_V53.from, V52_TO_V53.to]).toEqual([52, 53]);
    expect(MIGRATIONS.at(-1)).toBe(V52_TO_V53);
  });

  it('gives the colony an empty treasury, keeping the rest', () => {
    const colony = { nextAntId: 4, stores: { sugar: 1, protein: 2, water: 3 } };
    const out = V52_TO_V53.migrate({ config: {}, world: { colony } }) as {
      world: { colony: unknown };
    };
    expect(out.world.colony).toEqual({
      ...colony,
      treasury: { resin: 0, needles: 0, violetSeed: 0 },
    });
  });

  it('gives the tree the treasury upgrade, not made', () => {
    const projects = { building: null, levels: { cutting: 2 }, progress: { cutting: 0.5 } };
    const out = V52_TO_V53.migrate({ world: { colony: { projects } } }) as {
      world: { colony: { projects: unknown } };
    };
    expect(out.world.colony.projects).toEqual({
      building: null,
      levels: { cutting: 2, treasury: 0 },
      progress: { cutting: 0.5, treasury: 0 },
    });
  });

  it('leaves a save without a colony as it is', () => {
    const raw = { config: {}, world: { colony: null } };
    expect(V52_TO_V53.migrate(raw)).toEqual(raw);
  });
});
