import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V43_TO_V44 } from '@infrastructure/persistence/migrations/v43ToV44';
import { describe, expect, it } from 'vitest';

describe('V43_TO_V44', () => {
  it('is the step from version 43 to 44, and the last of the chain', () => {
    expect([V43_TO_V44.from, V43_TO_V44.to]).toEqual([43, 44]);
    expect(MIGRATIONS.at(-1)).toBe(V43_TO_V44);
  });

  it('lays no snow on an older garden', () => {
    const old = { config: {}, world: { moisture: { lastSlot: 3, surface: {}, nest: {} } } };
    expect(V43_TO_V44.migrate(old)).toEqual({
      config: {},
      world: { moisture: { lastSlot: 3, surface: {}, nest: {}, snowMm: 0 } },
    });
  });

  it('leaves a world without a garden as it is', () => {
    const old = { config: {}, world: { moisture: null } };
    expect(V43_TO_V44.migrate(old)).toEqual(old);
  });
});
