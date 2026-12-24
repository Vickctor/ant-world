import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V60_TO_V61 } from '@infrastructure/persistence/migrations/v60ToV61';
import { describe, expect, it } from 'vitest';

describe('V60_TO_V61', () => {
  it('is the step from version 60 to 61 in the chain', () => {
    expect([V60_TO_V61.from, V60_TO_V61.to]).toEqual([60, 61]);
    expect(MIGRATIONS).toContain(V60_TO_V61);
  });

  it('gives every aphid colony no eggs in the nest', () => {
    const raw = { world: { aphids: [{ plant: 0, count: 0, eggs: 12 }] } };
    expect(V60_TO_V61.migrate(raw)).toEqual({
      world: { aphids: [{ plant: 0, count: 0, eggs: 12, stored: 0 }] },
    });
  });

  it('leaves a game without aphids, and junk, alone', () => {
    expect(V60_TO_V61.migrate({ world: { aphids: null } })).toEqual({ world: { aphids: null } });
    expect(V60_TO_V61.migrate(null)).toBeNull();
  });
});
