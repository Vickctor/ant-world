import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V74_TO_V75 } from '@infrastructure/persistence/migrations/v74ToV75';
import { describe, expect, it } from 'vitest';

const colony = (level: number, settled: number) => ({
  ants: Array.from({ length: 230 }, (_, id) => ({ id })),
  brood: { cohorts: [{ count: 30 }, { count: 10 }] },
  growth: { level, settled },
});
const migrated = (level: number, settled: number) =>
  V74_TO_V75.migrate({ world: { colony: colony(level, settled) } });

describe('V74_TO_V75', () => {
  it('lets a colony that had reached every old level keep its size, its young with it', () => {
    expect([V74_TO_V75.from, V74_TO_V75.to]).toEqual([74, 75]);
    expect(MIGRATIONS).toContain(V74_TO_V75);
    expect(migrated(4, 0)).toEqual({ world: { colony: colony(4, 270) } });
    expect(migrated(4, 290)).toEqual({ world: { colony: colony(4, 290) } });
  });

  it('leaves the others, a game without a colony and odd data as they are', () => {
    expect(migrated(3, 90)).toEqual({ world: { colony: colony(3, 90) } });
    expect(V74_TO_V75.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V74_TO_V75.migrate(null)).toBeNull();
  });
});
