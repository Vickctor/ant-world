import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V55_TO_V56 } from '@infrastructure/persistence/migrations/v55ToV56';
import { describe, expect, it } from 'vitest';

describe('V55_TO_V56', () => {
  it('is the step from version 55 to 56, and the last of the chain', () => {
    expect([V55_TO_V56.from, V55_TO_V56.to]).toEqual([55, 56]);
    expect(MIGRATIONS.at(-1)).toBe(V55_TO_V56);
  });

  it('gives the colony no soldiers, and keeps the rest as it was', () => {
    const colony = {
      nextAntId: 4,
      ants: [{ id: 1, size: 1.2 }],
      rearing: { pace: 'plentiful' },
      brood: { cohorts: [{ stage: 'larva', count: 3 }], layCredit: 0.5 },
      projects: { building: null, levels: { larvaFeast: 2 }, progress: { larvaFeast: 0.5 } },
    };
    expect(V55_TO_V56.migrate({ config: {}, world: { colony } })).toEqual({
      config: {},
      world: {
        colony: {
          nextAntId: 4,
          ants: [{ id: 1, size: 1.2, soldier: false }],
          rearing: { pace: 'plentiful', soldiers: 'workers', soldierCredit: 0 },
          brood: { cohorts: [{ stage: 'larva', count: 3, soldier: false }], layCredit: 0.5 },
          projects: {
            building: null,
            levels: { larvaFeast: 2, soldierRearing: 0 },
            progress: { larvaFeast: 0.5, soldierRearing: 0 },
          },
        },
      },
    });
  });

  it('leaves a save without a colony, and a colony without young, as they are', () => {
    const raw = { config: {}, world: { colony: null } };
    expect(V55_TO_V56.migrate(raw)).toEqual(raw);
    const young = V55_TO_V56.migrate({ world: { colony: { ants: [], brood: null } } });
    expect(young).toEqual({ world: { colony: { ants: [], brood: null } } });
  });
});
