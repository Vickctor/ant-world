import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V16_TO_V17 } from '@infrastructure/persistence/migrations/v16ToV17';
import { V18_TO_V19 } from '@infrastructure/persistence/migrations/v18ToV19';
import { V19_TO_V20 } from '@infrastructure/persistence/migrations/v19ToV20';
import { V20_TO_V21 } from '@infrastructure/persistence/migrations/v20ToV21';
import { V32_TO_V33 } from '@infrastructure/persistence/migrations/v32ToV33';
import { V33_TO_V34 } from '@infrastructure/persistence/migrations/v33ToV34';
import { describe, expect, it } from 'vitest';
import { absence } from '../../../support/absenceFixtures';
import { runSteps, sampleSave, saveTestSimulation } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 16 wrote it: no progress, and a summary without stamps. */
function asVersion16(save: SaveGame): unknown {
  const { stamps: _stamps, ...lastAbsence } = absence();
  const { progress: _progress, ...rest } = save;
  return structuredClone({ ...rest, chronicle: { lastAbsence } });
}

describe('V16_TO_V17', () => {
  it('is the step from version 16 to 17, in its place in the chain', () => {
    expect([V16_TO_V17.from, V16_TO_V17.to]).toEqual([16, 17]);
    expect(MIGRATIONS[15]).toBe(V16_TO_V17);
  });

  it('gives the game no progress yet, and the latest absence no stamps', () => {
    const game = { config: { seed: 3 }, chronicle: { lastAbsence: { hatched: 2 } } };
    const before = structuredClone(game);
    expect(V16_TO_V17.migrate(game)).toEqual({
      config: { seed: 3 },
      chronicle: { lastAbsence: { hatched: 2, stamps: [] } },
      progress: null,
    });
    expect(game).toEqual(before);
    expect(V16_TO_V17.migrate({ chronicle: { lastAbsence: null } })).toEqual({
      chronicle: { lastAbsence: null },
      progress: null,
    });
    expect(V16_TO_V17.migrate(16)).toBe(16);
    expect(V16_TO_V17.migrate(null)).toBeNull();
  });

  it('turns a real version 16 save into one the schema check accepts, and it runs on', () => {
    const old = asVersion16(sampleSave());
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const parsed = parseSaveGame(
      V33_TO_V34.migrate(
        V32_TO_V33.migrate(
          V20_TO_V21.migrate(V19_TO_V20.migrate(V18_TO_V19.migrate(V16_TO_V17.migrate(old)))),
        ),
      ),
      MATERIALS,
    );
    expect(parsed.progress).toBeNull();
    expect(parsed.chronicle.lastAbsence?.stamps).toEqual([]);
    expect(hydrate(parsed).progress).toBeNull();
    const resumed = saveTestSimulation({ save: parsed });
    const before = resumed.stateHash();
    runSteps(resumed, 100);
    expect(resumed.stateHash()).not.toBe(before);
  });
});
