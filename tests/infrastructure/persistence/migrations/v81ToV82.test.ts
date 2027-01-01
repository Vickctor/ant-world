import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V81_TO_V82 } from '@infrastructure/persistence/migrations/v81ToV82';
import { describe, expect, it } from 'vitest';

describe('V81_TO_V82', () => {
  it('is the step from version 81 to 82, in the chain', () => {
    expect([V81_TO_V82.from, V81_TO_V82.to]).toEqual([81, 82]);
    expect(MIGRATIONS).toContain(V81_TO_V82);
  });

  it('leaves every chamber its purpose, and junk alone', () => {
    const plan = { zone: 1, keeps: 'sugar', sugarMg: 0, proteinMg: 2 };
    expect(V81_TO_V82.migrate({ world: { chamberPlans: [plan] } })).toEqual({
      world: { chamberPlans: [{ ...plan, purpose: null, turning: null }] },
    });
    expect(V81_TO_V82.migrate({ world: {} })).toEqual({ world: {} });
    expect(V81_TO_V82.migrate('junk')).toBe('junk');
  });
});
