import { V83_TO_V84 } from '@infrastructure/persistence/migrations/v83ToV84';
import { describe, expect, it } from 'vitest';

interface Flown {
  readonly world: { readonly flight?: { readonly fromYear: number } };
}

describe('schema 83 → 84', () => {
  const colony = { queen: {} };

  it('gives an older colony no winged ants, and counts no year as missed', () => {
    const at = (progress: unknown) =>
      (V83_TO_V84.migrate({ world: { colony }, progress }) as Flown).world.flight;
    expect(at({ year: { year: 3 } })).toEqual({
      ...{ wanted: true, fromYear: 4, plentySince: null, alates: null },
      ...{ swarm: null, results: [], seen: 0 },
    });
    expect(at({ year: null })?.fromYear).toBe(2);
    expect(at(null)?.fromYear).toBe(2);
  });

  it('gives a world without a colony none', () => {
    const migrated = V83_TO_V84.migrate({ world: { colony: null }, progress: null }) as Flown;
    expect(migrated.world.flight ?? null).toBeNull();
  });
});
