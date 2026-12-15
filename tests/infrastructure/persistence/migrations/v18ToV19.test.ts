import { NO_CHRONICLE } from '@domain/journal/Chronicle';
import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V18_TO_V19 } from '@infrastructure/persistence/migrations/v18ToV19';
import { V19_TO_V20 } from '@infrastructure/persistence/migrations/v19ToV20';
import { V20_TO_V21 } from '@infrastructure/persistence/migrations/v20ToV21';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 18 wrote it: the latest absence, and no story. */
function asVersion18(save: SaveGame): unknown {
  return structuredClone({ ...save, chronicle: { lastAbsence: null } });
}

describe('V18_TO_V19', () => {
  it('is the step from version 18 to 19, before the one to 20', () => {
    expect([V18_TO_V19.from, V18_TO_V19.to]).toEqual([18, 19]);
    expect(MIGRATIONS[17]).toBe(V18_TO_V19);
  });

  it('gives the chronicle an empty story, and leaves anything else alone', () => {
    const game = { config: { seed: 3 }, chronicle: { lastAbsence: null } };
    const before = structuredClone(game);
    const { queenMark: _mark, queenWeak: _weak, ...watch } = NO_CHRONICLE.watch;
    const { gauges: _gauges, ...story } = NO_CHRONICLE;
    const chronicle = { ...story, watch };
    expect(V18_TO_V19.migrate(game)).toEqual({ config: { seed: 3 }, chronicle });
    expect(game).toEqual(before);
    expect(V18_TO_V19.migrate({ chronicle: 5 })).toEqual({ chronicle: 5 });
    expect(V18_TO_V19.migrate(18)).toBe(18);
  });

  it('turns a version 18 save into one the schema check accepts, its story still to begin', () => {
    const old = asVersion18(sampleSave());
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const parsed = parseSaveGame(
      V20_TO_V21.migrate(V19_TO_V20.migrate(V18_TO_V19.migrate(old))),
      MATERIALS,
    );
    const chronicle = hydrate(parsed).chronicle;
    expect(chronicle.log.entries).toEqual([]);
    expect(chronicle.series.rows).toEqual([]);
    expect(chronicle.watch.day).toBeNull();
  });
});
