import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V22_TO_V23 } from '@infrastructure/persistence/migrations/v22ToV23';
import { V23_TO_V24 } from '@infrastructure/persistence/migrations/v23ToV24';
import { V27_TO_V28 } from '@infrastructure/persistence/migrations/v27ToV28';
import { V39_TO_V40 } from '@infrastructure/persistence/migrations/v39ToV40';
import { V40_TO_V41 } from '@infrastructure/persistence/migrations/v40ToV41';
import { V47_TO_V48 } from '@infrastructure/persistence/migrations/v47ToV48';
import { V52_TO_V53 } from '@infrastructure/persistence/migrations/v52ToV53';
import { V53_TO_V54 } from '@infrastructure/persistence/migrations/v53ToV54';
import { V54_TO_V55 } from '@infrastructure/persistence/migrations/v54ToV55';
import { V55_TO_V56 } from '@infrastructure/persistence/migrations/v55ToV56';
import { V61_TO_V62 } from '@infrastructure/persistence/migrations/v61ToV62';
import { V62_TO_V63 } from '@infrastructure/persistence/migrations/v62ToV63';
import { V63_TO_V64 } from '@infrastructure/persistence/migrations/v63ToV64';
import { V64_TO_V65 } from '@infrastructure/persistence/migrations/v64ToV65';
import { V65_TO_V66 } from '@infrastructure/persistence/migrations/v65ToV66';
import { V66_TO_V67 } from '@infrastructure/persistence/migrations/v66ToV67';
import { V68_TO_V69 } from '@infrastructure/persistence/migrations/v68ToV69';
import { V75_TO_V76 } from '@infrastructure/persistence/migrations/v75ToV76';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 22 wrote it: no upgrades, no ant sizes. */
function asVersion22(save: SaveGame): unknown {
  const raw = structuredClone(save) as unknown as {
    world: { colony: { projects?: unknown; ants: { size?: number }[] } };
  };
  delete raw.world.colony.projects;
  for (const ant of raw.world.colony.ants) delete ant.size;
  return raw;
}

/** The upgrades' later additions (M2-08b, M3-02b), and their levels (M5-04). */
const lastSteps = (raw: unknown) =>
  V75_TO_V76.migrate(
    V68_TO_V69.migrate(
      V66_TO_V67.migrate(
        V65_TO_V66.migrate(
          V64_TO_V65.migrate(
            V63_TO_V64.migrate(
              V62_TO_V63.migrate(
                V61_TO_V62.migrate(
                  V55_TO_V56.migrate(
                    V54_TO_V55.migrate(
                      V53_TO_V54.migrate(
                        V52_TO_V53.migrate(
                          V47_TO_V48.migrate(
                            V40_TO_V41.migrate(
                              V39_TO_V40.migrate(V27_TO_V28.migrate(V23_TO_V24.migrate(raw))),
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
  );

describe('V22_TO_V23', () => {
  it('is the step from version 22 to 23', () => {
    expect([V22_TO_V23.from, V22_TO_V23.to]).toEqual([22, 23]);
    expect(MIGRATIONS).toContain(V22_TO_V23);
  });

  it('gives a version 22 colony no upgrades and ants of the usual size', () => {
    const old = asVersion22(sampleSave());
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const state = hydrate(parseSaveGame(lastSteps(V22_TO_V23.migrate(old)), MATERIALS));
    const colony = state.colony;
    expect(colony?.projects.building).toBeNull();
    expect(colony?.projects.done('larvaFeast')).toBe(false);
    expect(colony?.population.agents.every((ant) => ant.size === 1)).toBe(true);
  });

  it('leaves a game without a colony alone', () => {
    expect(V22_TO_V23.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V22_TO_V23.migrate(22)).toBe(22);
  });
});
