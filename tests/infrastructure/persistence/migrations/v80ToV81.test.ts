import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V80_TO_V81 } from '@infrastructure/persistence/migrations/v80ToV81';
import { describe, expect, it } from 'vitest';

describe('V80_TO_V81', () => {
  it('is the step from version 80 to 81, in the chain', () => {
    expect([V80_TO_V81.from, V80_TO_V81.to]).toEqual([80, 81]);
    expect(MIGRATIONS).toContain(V80_TO_V81);
  });

  it('leaves every chamber as it was, and junk alone', () => {
    const raw = { time: 1, world: { zones: [] } };
    expect(V80_TO_V81.migrate(raw)).toEqual({ time: 1, world: { zones: [], chamberPlans: [] } });
    expect(V80_TO_V81.migrate('junk')).toBe('junk');
  });
});
