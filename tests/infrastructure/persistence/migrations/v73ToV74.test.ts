import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V73_TO_V74 } from '@infrastructure/persistence/migrations/v73ToV74';
import { describe, expect, it } from 'vitest';

describe('V73_TO_V74', () => {
  it('gives an older colony no second entrance, and keeps what it built', () => {
    expect([V73_TO_V74.from, V73_TO_V74.to]).toEqual([73, 74]);
    expect(MIGRATIONS).toContain(V73_TO_V74);
    const works = { rampart: 12, depots: [], robbedDay: 3 };
    expect(V73_TO_V74.migrate({ world: { works } })).toEqual({
      world: { works: { ...works, secondEntrance: null } },
    });
  });

  it('leaves a game without a colony, and odd data, as they are', () => {
    expect(V73_TO_V74.migrate({ world: { works: null } })).toEqual({ world: { works: null } });
    expect(V73_TO_V74.migrate(null)).toBeNull();
  });
});
