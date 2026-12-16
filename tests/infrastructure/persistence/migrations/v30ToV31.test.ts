import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V30_TO_V31 } from '@infrastructure/persistence/migrations/v30ToV31';
import { describe, expect, it } from 'vitest';

describe('V30_TO_V31', () => {
  it('is the step from version 30 to 31, and the last of the chain', () => {
    expect([V30_TO_V31.from, V30_TO_V31.to]).toEqual([30, 31]);
    expect(MIGRATIONS.at(-1)).toBe(V30_TO_V31);
  });

  it('knows of no insects in an older garden, and keeps the rest', () => {
    expect(V30_TO_V31.migrate({ world: { food: null }, config: 1 })).toEqual({
      world: { food: null, prey: null },
      config: 1,
    });
    expect(V30_TO_V31.migrate(30)).toBe(30);
  });
});
