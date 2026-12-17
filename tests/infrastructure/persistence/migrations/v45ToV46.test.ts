import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V45_TO_V46 } from '@infrastructure/persistence/migrations/v45ToV46';
import { describe, expect, it } from 'vitest';

describe('V45_TO_V46', () => {
  it('is the step from version 45 to 46, and the last of the chain', () => {
    expect([V45_TO_V46.from, V45_TO_V46.to]).toEqual([45, 46]);
    expect(MIGRATIONS.at(-1)).toBe(V45_TO_V46);
  });

  it('gives every plant’s aphids no winter eggs yet', () => {
    const old = { config: {}, world: { aphids: [{ plant: 0, count: 12 }] } };
    expect(V45_TO_V46.migrate(old)).toEqual({
      config: {},
      world: { aphids: [{ plant: 0, count: 12, eggs: 0 }] },
    });
  });

  it('leaves a world without aphids as it is', () => {
    const old = { config: {}, world: { aphids: null } };
    expect(V45_TO_V46.migrate(old)).toEqual(old);
  });
});
