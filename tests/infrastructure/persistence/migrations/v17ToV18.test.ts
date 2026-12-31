import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V17_TO_V18 } from '@infrastructure/persistence/migrations/v17ToV18';
import { V34_TO_V35 } from '@infrastructure/persistence/migrations/v34ToV35';
import { V65_TO_V66 } from '@infrastructure/persistence/migrations/v65ToV66';
import { V67_TO_V68 } from '@infrastructure/persistence/migrations/v67ToV68';
import { V68_TO_V69 } from '@infrastructure/persistence/migrations/v68ToV69';
import { V79_TO_V80 } from '@infrastructure/persistence/migrations/v79ToV80';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

const STAMPS = {
  sinceWorldMs: 1_000,
  earned: [{ id: 'firstEgg', worldMs: 60_000 }],
  seen: 1,
  tasted: ['honeydew'],
  raining: false,
};

/** `save` as version 17 wrote it: stamps, and no observations. */
function asVersion17(save: SaveGame): unknown {
  return structuredClone({ ...save, progress: { stamps: STAMPS } });
}

describe('V17_TO_V18', () => {
  it('is the step from version 17 to 18, after the one from 16', () => {
    expect([V17_TO_V18.from, V17_TO_V18.to]).toEqual([17, 18]);
    expect(MIGRATIONS[16]).toBe(V17_TO_V18);
  });

  it('gives a colony no observations yet, and leaves a game without one alone', () => {
    const game = { config: { seed: 3 }, progress: { stamps: STAMPS } };
    const before = structuredClone(game);
    expect(V17_TO_V18.migrate(game)).toEqual({
      config: { seed: 3 },
      progress: { stamps: STAMPS, observations: { slots: [], made: [], seen: 0, swapDay: null } },
    });
    expect(game).toEqual(before);
    expect(V17_TO_V18.migrate({ progress: null })).toEqual({ progress: null });
    expect(V17_TO_V18.migrate(17)).toBe(17);
  });

  it('turns a version 17 save into one the schema check accepts, with three places to deal', () => {
    const old = asVersion17(sampleSave());
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const parsed = parseSaveGame(
      V79_TO_V80.migrate(
        V68_TO_V69.migrate(
          V67_TO_V68.migrate(V65_TO_V66.migrate(V34_TO_V35.migrate(V17_TO_V18.migrate(old)))),
        ),
      ),
      MATERIALS,
    );
    expect(parsed.progress?.stamps).toEqual(STAMPS);
    const observations = hydrate(parsed).observations;
    expect(observations?.slots).toEqual([
      { id: null, fromDay: 0 },
      { id: null, fromDay: 0 },
      { id: null, fromDay: 0 },
    ]);
    expect(observations?.made).toEqual([]);
  });
});
