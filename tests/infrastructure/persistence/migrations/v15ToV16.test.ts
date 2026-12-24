import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V15_TO_V16 } from '@infrastructure/persistence/migrations/v15ToV16';
import { V16_TO_V17 } from '@infrastructure/persistence/migrations/v16ToV17';
import { V28_TO_V29 } from '@infrastructure/persistence/migrations/v28ToV29';
import { V29_TO_V30 } from '@infrastructure/persistence/migrations/v29ToV30';
import { V30_TO_V31 } from '@infrastructure/persistence/migrations/v30ToV31';
import { V32_TO_V33 } from '@infrastructure/persistence/migrations/v32ToV33';
import { V33_TO_V34 } from '@infrastructure/persistence/migrations/v33ToV34';
import { V36_TO_V37 } from '@infrastructure/persistence/migrations/v36ToV37';
import { V37_TO_V38 } from '@infrastructure/persistence/migrations/v37ToV38';
import { V38_TO_V39 } from '@infrastructure/persistence/migrations/v38ToV39';
import { V39_TO_V40 } from '@infrastructure/persistence/migrations/v39ToV40';
import { V40_TO_V41 } from '@infrastructure/persistence/migrations/v40ToV41';
import { V51_TO_V52 } from '@infrastructure/persistence/migrations/v51ToV52';
import { V61_TO_V62 } from '@infrastructure/persistence/migrations/v61ToV62';
import { V62_TO_V63 } from '@infrastructure/persistence/migrations/v62ToV63';
import { V63_TO_V64 } from '@infrastructure/persistence/migrations/v63ToV64';
import { V64_TO_V65 } from '@infrastructure/persistence/migrations/v64ToV65';
import { V65_TO_V66 } from '@infrastructure/persistence/migrations/v65ToV66';
import { V66_TO_V67 } from '@infrastructure/persistence/migrations/v66ToV67';
import { V68_TO_V69 } from '@infrastructure/persistence/migrations/v68ToV69';
import { describe, expect, it } from 'vitest';
import { runSteps, sampleSave, saveTestSimulation } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 15 wrote it: directives without a shift (and the 16 → 17 migration). */
function asVersion15(save: SaveGame): unknown {
  const directives = save.directives && { workShares: save.directives.workShares };
  return structuredClone({ ...save, directives });
}

describe('V15_TO_V16', () => {
  it('is the step from version 15 to 16', () => {
    expect([V15_TO_V16.from, V15_TO_V16.to]).toEqual([15, 16]);
    expect(MIGRATIONS).toContain(V15_TO_V16);
  });

  it('gives the directives no running shift, and leaves a game without them alone', () => {
    const game = { config: { seed: 3 }, directives: { workShares: { forage: 40 } } };
    const before = structuredClone(game);
    expect(V15_TO_V16.migrate(game)).toEqual({
      ...game,
      directives: { workShares: { forage: 40 }, shift: null },
    });
    expect(game).toEqual(before);
    expect(V15_TO_V16.migrate({ directives: null })).toEqual({ directives: null });
    expect(V15_TO_V16.migrate(15)).toBe(15);
    expect(V15_TO_V16.migrate(null)).toBeNull();
  });

  it('turns a real version 15 save into one the schema check accepts, and it runs on', () => {
    const old = asVersion15(sampleSave());
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const parsed = parseSaveGame(
      V68_TO_V69.migrate(
        V66_TO_V67.migrate(
          V65_TO_V66.migrate(
            V64_TO_V65.migrate(
              V63_TO_V64.migrate(
                V62_TO_V63.migrate(
                  V61_TO_V62.migrate(
                    V51_TO_V52.migrate(
                      V40_TO_V41.migrate(
                        V39_TO_V40.migrate(
                          V38_TO_V39.migrate(
                            V37_TO_V38.migrate(
                              V36_TO_V37.migrate(
                                V33_TO_V34.migrate(
                                  V32_TO_V33.migrate(
                                    V30_TO_V31.migrate(
                                      V29_TO_V30.migrate(
                                        V28_TO_V29.migrate(
                                          V16_TO_V17.migrate(V15_TO_V16.migrate(old)),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
      MATERIALS,
    );
    expect(parsed.directives?.shift).toBeNull();
    expect(hydrate(parsed).temporary?.shift).toBeNull();
    const resumed = saveTestSimulation({ save: parsed });
    const before = resumed.stateHash();
    runSteps(resumed, 100);
    expect(resumed.stateHash()).not.toBe(before);
  });
});
