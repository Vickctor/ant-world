import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V79_TO_V80 } from '@infrastructure/persistence/migrations/v79ToV80';
import { describe, expect, it } from 'vitest';

describe('V79_TO_V80', () => {
  it('is the step from version 79 to 80, in the chain', () => {
    expect([V79_TO_V80.from, V79_TO_V80.to]).toEqual([79, 80]);
    expect(MIGRATIONS).toContain(V79_TO_V80);
  });

  it('starts an older colony on an empty page of animals', () => {
    const raw = { world: 1, progress: { stamps: {}, year: null } };
    expect(V79_TO_V80.migrate(raw)).toEqual({
      world: 1,
      progress: { stamps: {}, year: null, sightings: { made: [], seen: 0 } },
    });
  });

  it('leaves a save without a colony, and junk, alone', () => {
    const raw = { progress: null };
    expect(V79_TO_V80.migrate(raw)).toBe(raw);
    expect(V79_TO_V80.migrate('junk')).toBe('junk');
  });
});
