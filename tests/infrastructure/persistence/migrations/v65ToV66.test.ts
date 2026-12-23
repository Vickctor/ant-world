import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V65_TO_V66 } from '@infrastructure/persistence/migrations/v65ToV66';
import { describe, expect, it } from 'vitest';

describe('V65_TO_V66', () => {
  it('starts the great missions with none done', () => {
    expect([V65_TO_V66.from, V65_TO_V66.to]).toEqual([65, 66]);
    expect(MIGRATIONS).toContain(V65_TO_V66);
    expect(V65_TO_V66.migrate({ progress: { missions: { done: 2 } } })).toEqual({
      progress: { missions: { done: 2, chain: [], chainSeen: 0 } },
    });
  });

  it('leaves a game without a colony, and odd data, as they are', () => {
    expect(V65_TO_V66.migrate({ progress: null })).toEqual({ progress: null });
    expect(V65_TO_V66.migrate(null)).toBeNull();
  });
});
