import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V64_TO_V65 } from '@infrastructure/persistence/migrations/v64ToV65';
import { describe, expect, it } from 'vitest';

describe('V64_TO_V65', () => {
  it('turns the one eating choice into one per plant', () => {
    expect([V64_TO_V65.from, V64_TO_V65.to]).toEqual([64, 65]);
    expect(MIGRATIONS).toContain(V64_TO_V65);
    expect(V64_TO_V65.migrate({ directives: { eatAphids: true } })).toEqual({
      directives: { aphidEating: [0, 1, 2] },
    });
    expect(V64_TO_V65.migrate({ directives: { eatAphids: false } })).toEqual({
      directives: { aphidEating: [] },
    });
  });

  it('leaves odd data to the check', () => {
    expect(V64_TO_V65.migrate({ directives: null })).toEqual({ directives: null });
    expect(V64_TO_V65.migrate(null)).toBeNull();
  });
});
