import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V31_TO_V32 } from '@infrastructure/persistence/migrations/v31ToV32';
import { describe, expect, it } from 'vitest';

describe('V31_TO_V32', () => {
  it('is the step from version 31 to 32, and the last of the chain', () => {
    expect([V31_TO_V32.from, V31_TO_V32.to]).toEqual([31, 32]);
    expect(MIGRATIONS.at(-1)).toBe(V31_TO_V32);
  });

  it('knows of no insects in an older garden, and keeps the rest', () => {
    expect(V31_TO_V32.migrate({ world: { food: null }, config: 1 })).toEqual({
      world: { food: null, prey: null },
      config: 1,
    });
    expect(V31_TO_V32.migrate(30)).toBe(30);
  });
});
