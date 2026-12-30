import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V76_TO_V77 } from '@infrastructure/persistence/migrations/v76ToV77';
import { describe, expect, it } from 'vitest';

describe('V76_TO_V77', () => {
  it('is the step from version 76 to 77, in the chain', () => {
    expect([V76_TO_V77.from, V76_TO_V77.to]).toEqual([76, 77]);
    expect(MIGRATIONS).toContain(V76_TO_V77);
  });

  it('gives a garden birds not reckoned with yet, and the last absence no loss to them', () => {
    const raw = {
      world: { story: {}, wilds: 1 },
      chronicle: { lastAbsence: { departed: { age: 2 } }, lines: [] },
    };
    expect(V76_TO_V77.migrate(raw)).toEqual({
      world: { story: {}, wilds: 1, birds: { seenTo: null, visit: null, caught: 0 } },
      chronicle: { lastAbsence: { departed: { age: 2, bird: 0 } }, lines: [] },
    });
  });

  it('gives none where there is no garden, and leaves junk alone', () => {
    expect(V76_TO_V77.migrate({ world: { story: null }, chronicle: null })).toEqual({
      world: { story: null, birds: null },
      chronicle: null,
    });
    expect(V76_TO_V77.migrate(null)).toBeNull();
  });
});
