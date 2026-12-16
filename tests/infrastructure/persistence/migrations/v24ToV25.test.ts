import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V24_TO_V25 } from '@infrastructure/persistence/migrations/v24ToV25';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

type Raw = Record<string, Record<string, Record<string, unknown>>>;

/** `save` as version 24 wrote it: no digging share, no digging trips, no digging. */
function asVersion24(save: SaveGame): unknown {
  const raw = structuredClone(save) as unknown as Raw;
  const shares = raw.directives?.workShares as Record<string, number>;
  shares.reserve = (shares.reserve ?? 0) + (shares.dig ?? 0);
  delete shares.dig;
  const trips = raw.world?.labor?.trips as Record<string, unknown> | undefined;
  if (trips) delete trips.dig;
  delete raw.world?.digging;
  return raw;
}

describe('V24_TO_V25', () => {
  it('is the step from version 24 to 25, and the last of the chain', () => {
    expect([V24_TO_V25.from, V24_TO_V25.to]).toEqual([24, 25]);
    expect(MIGRATIONS.at(-1)).toBe(V24_TO_V25);
  });

  it('gives a version 24 colony no digging share, no digging trips and nothing marked', () => {
    const save = sampleSave();
    const old = asVersion24(save);
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const state = hydrate(parseSaveGame(V24_TO_V25.migrate(old), MATERIALS));
    expect(state.shares?.of('dig')).toBe(0);
    expect(state.digging?.save()).toEqual({ nextId: 1, marks: [], begun: [], moundMm3: 0 });
  });

  it('gives a game without a colony no digging, and leaves anything else alone', () => {
    expect(V24_TO_V25.migrate({ world: { colony: null } })).toEqual({
      world: { colony: null, digging: null },
    });
    expect(V24_TO_V25.migrate(24)).toBe(24);
  });
});
