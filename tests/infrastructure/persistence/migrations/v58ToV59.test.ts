import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V58_TO_V59 } from '@infrastructure/persistence/migrations/v58ToV59';
import { describe, expect, it } from 'vitest';

describe('V58_TO_V59', () => {
  it('is the step from version 58 to 59, and the last of the chain', () => {
    expect([V58_TO_V59.from, V58_TO_V59.to]).toEqual([58, 59]);
    expect(MIGRATIONS.at(-1)).toBe(V58_TO_V59);
  });

  it('gives a garden its web spider, still without a web, and keeps the rest', () => {
    const raw = { config: { seed: 4 }, world: { story: { last: 'quiet' }, nest: 1 } };
    expect(V58_TO_V59.migrate(raw)).toEqual({
      config: { seed: 4 },
      world: { story: { last: 'quiet' }, nest: 1, webs: { nextDay: null, nextId: 1, web: null } },
    });
  });

  it('gives none where there is no garden, and leaves junk alone', () => {
    const raw = { world: { story: null } };
    expect(V58_TO_V59.migrate(raw)).toEqual({ world: { story: null, webs: null } });
    expect(V58_TO_V59.migrate(null)).toBeNull();
  });
});
