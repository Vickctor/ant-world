import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V72_TO_V73 } from '@infrastructure/persistence/migrations/v72ToV73';
import { describe, expect, it } from 'vitest';

describe('V72_TO_V73', () => {
  it('gives an older colony nothing built in the garden', () => {
    expect([V72_TO_V73.from, V72_TO_V73.to]).toEqual([72, 73]);
    expect(MIGRATIONS).toContain(V72_TO_V73);
    const works = { rampart: null, depots: [], robbedDay: null };
    const migrated = V72_TO_V73.migrate({ world: { colony: {} } });
    expect(migrated).toEqual({ world: { colony: {}, works } });
  });

  it('leaves a game without a colony, and odd data, without them', () => {
    expect(V72_TO_V73.migrate({ world: { colony: null } })).toEqual({
      world: { colony: null, works: null },
    });
    expect(V72_TO_V73.migrate(null)).toBeNull();
  });
});
