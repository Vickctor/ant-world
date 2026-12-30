import { DEFAULT_DIFFICULTY } from '@content/balance/difficulty';
import { NEW_LIFE } from '@domain/colony/AntLife';
import { NO_HARDSHIP } from '@domain/colony/Hardship';
import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V13_TO_V14 } from '@infrastructure/persistence/migrations/v13ToV14';
import { V14_TO_V15 } from '@infrastructure/persistence/migrations/v14ToV15';
import { V18_TO_V19 } from '@infrastructure/persistence/migrations/v18ToV19';
import { V19_TO_V20 } from '@infrastructure/persistence/migrations/v19ToV20';
import { V20_TO_V21 } from '@infrastructure/persistence/migrations/v20ToV21';
import { V22_TO_V23 } from '@infrastructure/persistence/migrations/v22ToV23';
import { V23_TO_V24 } from '@infrastructure/persistence/migrations/v23ToV24';
import { V27_TO_V28 } from '@infrastructure/persistence/migrations/v27ToV28';
import { V38_TO_V39 } from '@infrastructure/persistence/migrations/v38ToV39';
import { V39_TO_V40 } from '@infrastructure/persistence/migrations/v39ToV40';
import { V40_TO_V41 } from '@infrastructure/persistence/migrations/v40ToV41';
import { V41_TO_V42 } from '@infrastructure/persistence/migrations/v41ToV42';
import { V42_TO_V43 } from '@infrastructure/persistence/migrations/v42ToV43';
import { V44_TO_V45 } from '@infrastructure/persistence/migrations/v44ToV45';
import { V45_TO_V46 } from '@infrastructure/persistence/migrations/v45ToV46';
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
import { V70_TO_V71 } from '@infrastructure/persistence/migrations/v70ToV71';
import { V75_TO_V76 } from '@infrastructure/persistence/migrations/v75ToV76';
import { describe, expect, it } from 'vitest';
import { runSteps, sampleSave, saveTestSimulation } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** A version 13 game: a queen and two workers, as that version saved them. */
function oldGame() {
  const ants = [
    { id: 1, caste: 'queen', name: 'Napfény', bornAt: -400, chamber: 2 },
    { id: 2, caste: 'worker', name: 'Mák', bornAt: -30, chamber: null },
    { id: 4, caste: 'worker', name: 'Pötty', bornAt: 12, chamber: null },
  ];
  const colony = {
    nextAntId: 5,
    ants,
    stores: { sugar: 3, protein: 2, water: 1 },
    waste: { nestMg: 0.5, middenMg: 1 },
    brood: null,
  };
  return {
    config: { seed: 77 },
    time: { tick: 9, pendingMs: 0 },
    world: { nest: null, colony, labor: null },
    directives: null,
  };
}

interface Migrated {
  config: Record<string, unknown>;
  world: { colony: Record<string, unknown> & { ants: Record<string, unknown>[] } };
}

const migrated = (game: unknown) => V13_TO_V14.migrate(game) as Migrated;

/** `save` as version 13 wrote it: without anything schema 14 added. */
function asVersion13(save: SaveGame): unknown {
  const colony = save.world.colony;
  if (!colony) throw new Error('a colony expected');
  const { nextAntId, stores, waste, brood } = colony;
  const ants = colony.ants.map(({ id, caste, name, bornAt, chamber }) => ({
    id,
    caste,
    name,
    bornAt,
    chamber,
  }));
  const { chronicle: _schema15, ...older } = save;
  return structuredClone({
    ...older,
    config: { seed: save.config.seed },
    world: { ...save.world, colony: { nextAntId, ants, stores, waste, brood } },
  });
}

/**
 * The upgrades' later additions (M2-08b, M3-02b), the cold (M4-02), the aphids' eggs (M4-02b),
 * the upgrade levels (M5-04).
 */
const lastSteps = (raw: unknown) =>
  V75_TO_V76.migrate(
    V70_TO_V71.migrate(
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
                              V45_TO_V46.migrate(V44_TO_V45.migrate(lastButOne(raw))),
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
const lastButOne = (raw: unknown) =>
  V42_TO_V43.migrate(
    V41_TO_V42.migrate(
      V40_TO_V41.migrate(
        V39_TO_V40.migrate(V38_TO_V39.migrate(V27_TO_V28.migrate(V23_TO_V24.migrate(raw)))),
      ),
    ),
  );
/** The hardship as schema 14 wrote it: before schema 39 (MS-07) nobody drowned. */
const { drowned: _, chilled: _chilled, ...V14_HARDSHIP } = NO_HARDSHIP;
/** The life story as schema 14 wrote it: before schema 41 (M3-03) nobody counted pellets. */
const { pellets: _pellets, chillMs: _chillMs, led: _led, ...V14_LIFE } = NEW_LIFE;

describe('V13_TO_V14', () => {
  it('is the step from version 13 to 14, and part of the chain', () => {
    expect([V13_TO_V14.from, V13_TO_V14.to]).toEqual([13, 14]);
    expect(MIGRATIONS).toContain(V13_TO_V14);
  });

  it('goes on in normal mode, with a colony that has no name yet', () => {
    const game = oldGame();
    expect(DEFAULT_DIFFICULTY).toBe('normal');
    expect(migrated(game).config).toEqual({ seed: 77, difficulty: 'normal', colonyName: '' });
  });

  it('starts every ant’s life story now: nothing done, unknown to the player, staying', () => {
    const game = oldGame();
    const { ants } = migrated(game).world.colony;
    expect(ants).toHaveLength(3);
    ants.forEach((ant, k) => {
      expect(ant).toMatchObject({ ...game.world.colony.ants[k] });
      expect(ant.life).toEqual(V14_LIFE);
      expect([ant.familiar, ant.leaving]).toEqual([false, false]);
    });
    // Every ant has a story of its own, not a shared one.
    expect(ants[1]?.life).not.toBe(ants[2]?.life);
  });

  it('finds the queen well, and gives no other ant a condition', () => {
    const { ants } = migrated(oldGame()).world.colony;
    expect(ants.map((ant) => ant.condition)).toEqual([1, null, null]);
  });

  it('gives the colony no hardship, no bodies and nobody to remember', () => {
    const { colony } = migrated(oldGame()).world;
    expect(colony.hardship).toEqual(V14_HARDSHIP);
    expect(colony.corpses).toEqual([]);
    expect(colony.departed).toEqual([]);
  });

  it('keeps everything else as it was', () => {
    const game = oldGame();
    const { ants, ...colony } = game.world.colony;
    expect(V13_TO_V14.migrate(game)).toEqual({
      ...game,
      config: { seed: 77, difficulty: 'normal', colonyName: '' },
      world: {
        ...game.world,
        colony: {
          ...colony,
          ants: ants.map((ant) => ({
            ...ant,
            life: V14_LIFE,
            familiar: false,
            leaving: false,
            condition: ant.caste === 'queen' ? 1 : null,
          })),
          hardship: V14_HARDSHIP,
          corpses: [],
          departed: [],
        },
      },
    });
  });

  it('does not change the old data in place', () => {
    const game = oldGame();
    const before = structuredClone(game);
    V13_TO_V14.migrate(game);
    expect(game).toEqual(before);
    expect(game.config).not.toHaveProperty('difficulty');
    expect(game.world.colony).not.toHaveProperty('hardship');
    expect(game.world.colony.ants[0]).not.toHaveProperty('life');
  });

  it('gives a game without a colony its mode and name only', () => {
    const game = { config: { seed: 3 }, world: { nest: null, colony: null } };
    expect(V13_TO_V14.migrate(game)).toEqual({
      config: { seed: 3, difficulty: 'normal', colonyName: '' },
      world: { nest: null, colony: null },
    });
    expect(V13_TO_V14.migrate({ config: { seed: 3 }, world: null })).toEqual({
      config: { seed: 3, difficulty: 'normal', colonyName: '' },
      world: null,
    });
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V13_TO_V14.migrate(13)).toBe(13);
    expect(V13_TO_V14.migrate(null)).toBeNull();
    // Ants that are not a list, or not objects, stay as they are.
    const odd = { config: { seed: 1 }, world: { colony: { ants: 'none' } } };
    expect(migrated(odd).world.colony.ants).toBe('none');
    const mixed = { config: { seed: 1 }, world: { colony: { ants: [7, null] } } };
    expect(migrated(mixed).world.colony.ants).toEqual([7, null]);
  });

  it('turns a real version 13 save into one the schema check accepts, with the defaults', () => {
    const sample = sampleSave();
    const old = asVersion13(sample);
    // As it is, the new schema refuses it.
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);

    // Schema 15's additions (M2-06) come from the next step of the chain.
    const parsed = parseSaveGame(
      lastSteps(
        V22_TO_V23.migrate(
          V20_TO_V21.migrate(
            V19_TO_V20.migrate(V18_TO_V19.migrate(V14_TO_V15.migrate(V13_TO_V14.migrate(old)))),
          ),
        ),
      ),
      MATERIALS,
    );
    const colony = sample.world.colony;
    if (!colony) throw new Error('a colony expected');
    expect(parsed).toEqual({
      ...sample,
      config: {
        ...{ seed: sample.config.seed, difficulty: 'normal', colonyName: '', nest: 'ready' },
        calendar: { mode: 'garden', originMs: sample.time.worldMs },
      },
      world: {
        ...sample.world,
        colony: {
          ...colony,
          ants: colony.ants.map((ant) => ({ ...ant, life: NEW_LIFE, familiar: false })),
          hardship: NO_HARDSHIP,
          corpses: [],
          departed: [],
        },
      },
    });
  });

  it('loads the old game: the queen is well, nobody has died, and it runs on', () => {
    const parsed = parseSaveGame(
      lastSteps(
        V22_TO_V23.migrate(
          V20_TO_V21.migrate(
            V19_TO_V20.migrate(
              V18_TO_V19.migrate(V14_TO_V15.migrate(V13_TO_V14.migrate(asVersion13(sampleSave())))),
            ),
          ),
        ),
      ),
      MATERIALS,
    );
    const colony = hydrate(parsed).colony;
    expect(colony?.queen?.condition).toBe(1);
    expect(colony?.population.agents.every((ant) => !ant.familiar && !ant.leaving)).toBe(true);
    expect(colony?.population.agents.every((ant) => ant.life.outsideMs === 0)).toBe(true);
    expect(colony?.corpses.items).toEqual([]);
    expect(colony?.departed.items).toEqual([]);
    expect(colony?.hardship.data()).toEqual(NO_HARDSHIP);
    const resumed = saveTestSimulation({ save: parsed });
    expect(resumed.config).toEqual({
      seed: 42,
      difficulty: 'normal',
      colonyName: '',
      nest: 'ready',
      calendar: { mode: 'garden', originMs: parsed.time.worldMs },
    });
    const before = resumed.stateHash();
    runSteps(resumed, 100);
    expect(resumed.stateHash()).not.toBe(before);
    expect(resumed.colony?.population.size).toBe(colony?.population.size);
  });
});
