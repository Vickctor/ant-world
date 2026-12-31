import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V77_TO_V78 } from '@infrastructure/persistence/migrations/v77ToV78';
import { describe, expect, it } from 'vitest';

describe('V77_TO_V78', () => {
  it('is the step from version 77 to 78, in the chain', () => {
    expect([V77_TO_V78.from, V77_TO_V78.to]).toEqual([77, 78]);
    expect(MIGRATIONS).toContain(V77_TO_V78);
  });

  it('gives a garden nobody in wait yet, and the last absence no loss to an antlion', () => {
    const raw = {
      world: { story: {}, birds: 1 },
      chronicle: { lastAbsence: { departed: { age: 2 } }, lines: [] },
    };
    expect(V77_TO_V78.migrate(raw)).toEqual({
      world: {
        ...{ story: {}, birds: 1 },
        ambushes: { nextId: 1, seenTo: null, nextAt: {}, list: [] },
        ladybirds: { slot: null, nextId: 1, guest: null },
      },
      chronicle: { lastAbsence: { departed: { age: 2, antlion: 0 } }, lines: [] },
    });
  });

  it('gives none where there is no garden, and leaves junk alone', () => {
    expect(V77_TO_V78.migrate({ world: { story: null }, chronicle: null })).toEqual({
      world: { story: null, ambushes: null, ladybirds: null },
      chronicle: null,
    });
    expect(V77_TO_V78.migrate(null)).toBeNull();
  });
});
