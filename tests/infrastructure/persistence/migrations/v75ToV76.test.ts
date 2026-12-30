import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V75_TO_V76 } from '@infrastructure/persistence/migrations/v75ToV76';
import { describe, expect, it } from 'vitest';

describe('V75_TO_V76', () => {
  it('asks nothing for an older colony’s queen, and keeps the rest', () => {
    expect([V75_TO_V76.from, V75_TO_V76.to]).toEqual([75, 76]);
    expect(MIGRATIONS).toContain(V75_TO_V76);
    const rearing = { pace: 'plentiful', soldiers: 'few', soldierCredit: 0.5 };
    expect(V75_TO_V76.migrate({ world: { colony: { nextAntId: 4, rearing } } })).toEqual({
      world: { colony: { nextAntId: 4, rearing: { ...rearing, queenFirst: false, escort: 0 } } },
    });
  });

  it('leaves a game without a colony and odd data as they are', () => {
    expect(V75_TO_V76.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V75_TO_V76.migrate(null)).toBeNull();
  });
});
