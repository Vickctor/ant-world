import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V20_TO_V21 } from '@infrastructure/persistence/migrations/v20ToV21';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 20 wrote it: no gauges in the chronicle. */
function asVersion20(save: SaveGame): unknown {
  const raw = structuredClone(save) as unknown as { chronicle: { gauges?: unknown } };
  delete raw.chronicle.gauges;
  return raw;
}

describe('V20_TO_V21', () => {
  it('is the step from version 20 to 21, and the last of the chain', () => {
    expect([V20_TO_V21.from, V20_TO_V21.to]).toEqual([20, 21]);
    expect(MIGRATIONS.at(-1)).toBe(V20_TO_V21);
  });

  it('gives the chronicle no gauges yet, and leaves anything else alone', () => {
    const game = { config: { seed: 3 }, chronicle: { lastAbsence: null } };
    const before = structuredClone(game);
    expect(V20_TO_V21.migrate(game)).toEqual({
      config: { seed: 3 },
      chronicle: { lastAbsence: null, gauges: [] },
    });
    expect(game).toEqual(before);
    expect(V20_TO_V21.migrate({ chronicle: null })).toEqual({ chronicle: null });
    expect(V20_TO_V21.migrate(20)).toBe(20);
  });

  it('turns a version 20 save into one the schema check accepts, its gauges still unread', () => {
    const old = asVersion20(sampleSave());
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const state = hydrate(parseSaveGame(V20_TO_V21.migrate(old), MATERIALS));
    expect(state.chronicle.gauges.seen).toBe(false);
  });
});
