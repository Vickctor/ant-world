import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V67_TO_V68 } from '@infrastructure/persistence/migrations/v67ToV68';
import { describe, expect, it } from 'vitest';

describe('V67_TO_V68', () => {
  it('leaves the colony’s years to begin with its next step', () => {
    expect([V67_TO_V68.from, V67_TO_V68.to]).toEqual([67, 68]);
    expect(MIGRATIONS).toContain(V67_TO_V68);
    expect(V67_TO_V68.migrate({ progress: { stamps: 1 } })).toEqual({
      progress: { stamps: 1, year: null },
    });
  });

  it('leaves a game without a colony, and odd data, as they are', () => {
    expect(V67_TO_V68.migrate({ progress: null })).toEqual({ progress: null });
    expect(V67_TO_V68.migrate(null)).toBeNull();
  });
});
