import { NO_CHRONICLE } from '@domain/journal/Chronicle';
import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V14_TO_V15 } from '@infrastructure/persistence/migrations/v14ToV15';
import { V15_TO_V16 } from '@infrastructure/persistence/migrations/v15ToV16';
import { V16_TO_V17 } from '@infrastructure/persistence/migrations/v16ToV17';
import { V18_TO_V19 } from '@infrastructure/persistence/migrations/v18ToV19';
import { V19_TO_V20 } from '@infrastructure/persistence/migrations/v19ToV20';
import { V20_TO_V21 } from '@infrastructure/persistence/migrations/v20ToV21';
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

/** `save` as version 14 wrote it: without the chronicle, the colony's record and the shift. */
function asVersion14(save: SaveGame): unknown {
  const { chronicle: _chronicle, directives, ...rest } = save;
  const older = { ...rest, directives: directives && { workShares: directives.workShares } };
  const colony = save.world.colony;
  if (!colony) throw new Error('a colony expected');
  const { record: _record, ...colonyOf14 } = colony;
  return structuredClone({ ...older, world: { ...save.world, colony: colonyOf14 } });
}

describe('V14_TO_V15', () => {
  it('is the step from version 14 to 15, and part of the chain', () => {
    expect([V14_TO_V15.from, V14_TO_V15.to]).toEqual([14, 15]);
    expect(MIGRATIONS).toContain(V14_TO_V15);
  });

  it('gives the game no summary yet, and the colony a record of the workers it has', () => {
    const game = {
      config: { seed: 3 },
      world: {
        colony: {
          ants: [
            { id: 1, caste: 'queen' },
            { id: 2, caste: 'worker' },
            { id: 3, caste: 'worker' },
          ],
        },
      },
    };
    const before = structuredClone(game);
    expect(V14_TO_V15.migrate(game)).toEqual({
      ...game,
      chronicle: { lastAbsence: null },
      world: { colony: { ...game.world.colony, record: { peakWorkers: 2, hatched: 0 } } },
    });
    expect(game).toEqual(before);
  });

  it('gives a game without a colony its chronicle only, and leaves odd data to the check', () => {
    expect(V14_TO_V15.migrate({ world: { colony: null } })).toEqual({
      world: { colony: null },
      chronicle: { lastAbsence: null },
    });
    expect(V14_TO_V15.migrate(14)).toBe(14);
    expect(V14_TO_V15.migrate(null)).toBeNull();
  });

  it('turns a real version 14 save into one the schema check accepts, and it runs on', () => {
    const sample = sampleSave();
    const old = asVersion14(sample);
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
                                          V20_TO_V21.migrate(
                                            V19_TO_V20.migrate(
                                              V18_TO_V19.migrate(
                                                V16_TO_V17.migrate(
                                                  V15_TO_V16.migrate(V14_TO_V15.migrate(old)),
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
            ),
          ),
        ),
      ),
      MATERIALS,
    );
    const workers = sample.world.colony?.ants.filter((ant) => ant.caste === 'worker').length;
    expect(parsed.world.colony?.record).toEqual({ peakWorkers: workers, hatched: 0 });
    expect(parsed.chronicle).toEqual(NO_CHRONICLE);
    expect(hydrate(parsed).colony?.record.peakWorkers).toBe(workers);
    const resumed = saveTestSimulation({ save: parsed });
    const before = resumed.stateHash();
    runSteps(resumed, 100);
    expect(resumed.stateHash()).not.toBe(before);
  });
});
