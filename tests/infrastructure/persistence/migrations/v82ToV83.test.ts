import { V82_TO_V83 } from '@infrastructure/persistence/migrations/v82ToV83';
import { describe, expect, it } from 'vitest';

describe('schema 82 → 83', () => {
  it('has all the waste lie beside the food', () => {
    const waste = { nestMg: 3, middenMg: 1, mouldMg: 1 };
    expect(V82_TO_V83.migrate({ world: { colony: { waste } } })).toEqual({
      world: { colony: { waste: { ...waste, apartMg: 0 } } },
    });
    const without = { world: { colony: { waste: null } } };
    expect(V82_TO_V83.migrate(without)).toEqual(without);
    expect(V82_TO_V83.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
  });
});
