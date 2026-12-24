import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V70_TO_V71 } from '@infrastructure/persistence/migrations/v70ToV71';
import { describe, expect, it } from 'vitest';

describe('V70_TO_V71', () => {
  it('lets an older colony keep its size, its young with it, at no level', () => {
    expect([V70_TO_V71.from, V70_TO_V71.to]).toEqual([70, 71]);
    expect(MIGRATIONS).toContain(V70_TO_V71);
    const colony = { ants: [{}, {}, {}], brood: { cohorts: [{ count: 5 }, { count: 7 }] } };
    expect(V70_TO_V71.migrate({ world: { colony } })).toEqual({
      world: { colony: { ...colony, growth: { level: 0, settled: 15 } } },
    });
  });

  it('counts the ants alone without young, and leaves a game without a colony', () => {
    expect(V70_TO_V71.migrate({ world: { colony: { ants: [{}], brood: null } } })).toEqual({
      world: { colony: { ants: [{}], brood: null, growth: { level: 0, settled: 1 } } },
    });
    expect(V70_TO_V71.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V70_TO_V71.migrate(null)).toBeNull();
  });
});
