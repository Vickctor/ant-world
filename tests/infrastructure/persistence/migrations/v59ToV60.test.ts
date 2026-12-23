import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V59_TO_V60 } from '@infrastructure/persistence/migrations/v59ToV60';
import { describe, expect, it } from 'vitest';

describe('V59_TO_V60', () => {
  it('is the step from version 59 to 60, and the last of the chain', () => {
    expect([V59_TO_V60.from, V59_TO_V60.to]).toEqual([59, 60]);
    expect(MIGRATIONS.at(-1)).toBe(V59_TO_V60);
  });

  it('gives a garden areas nobody has found, and the last absence no loss in them', () => {
    const raw = {
      world: { story: {}, webs: 1 },
      chronicle: { lastAbsence: { departed: { age: 2 } }, lines: [] },
    };
    expect(V59_TO_V60.migrate(raw)).toEqual({
      world: { story: {}, webs: 1, wilds: [] },
      chronicle: { lastAbsence: { departed: { age: 2, wild: 0 } }, lines: [] },
    });
  });

  it('gives none where there is no garden, and leaves junk alone', () => {
    expect(V59_TO_V60.migrate({ world: { story: null }, chronicle: null })).toEqual({
      world: { story: null, wilds: null },
      chronicle: null,
    });
    expect(V59_TO_V60.migrate(null)).toBeNull();
  });
});
