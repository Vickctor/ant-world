import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V42_TO_V43 } from '@infrastructure/persistence/migrations/v42ToV43';
import { describe, expect, it } from 'vitest';

describe('V42_TO_V43', () => {
  it('is the step from version 42 to 43, and the last of the chain', () => {
    expect([V42_TO_V43.from, V42_TO_V43.to]).toEqual([42, 43]);
    expect(MIGRATIONS.at(-1)).toBe(V42_TO_V43);
  });

  it('goes on in a garden year that began when the game was saved, with no date shift', () => {
    const old = {
      config: { seed: 7, nest: 'ready' },
      time: { worldMs: 1_800_000_000_000 },
      world: { day: { follow: true, overrideMin: null } },
      chronicle: { lastAbsence: null },
    };
    expect(V42_TO_V43.migrate(old)).toEqual({
      config: { seed: 7, nest: 'ready', calendar: { mode: 'garden', originMs: 1_800_000_000_000 } },
      time: { worldMs: 1_800_000_000_000 },
      world: { day: { follow: true, overrideMin: null }, season: { shiftDays: 0 } },
      chronicle: { lastAbsence: null },
    });
  });

  it('counts no snow in the latest absence’s weather', () => {
    const weatherHours = { clear: 3, overcast: 1, rain: 2, drought: 0, heat: 0 };
    const old = {
      config: {},
      time: { worldMs: 5 },
      world: { day: null },
      chronicle: { lastAbsence: { weatherHours }, days: [] },
    };
    const migrated = V42_TO_V43.migrate(old) as { chronicle: unknown; world: unknown };
    expect(migrated.world).toEqual({ day: null, season: null });
    expect(migrated.chronicle).toEqual({
      lastAbsence: { weatherHours: { ...weatherHours, snow: 0 } },
      days: [],
    });
  });

  it('leaves what is not a save alone', () => {
    expect(V42_TO_V43.migrate(42)).toBe(42);
  });
});
