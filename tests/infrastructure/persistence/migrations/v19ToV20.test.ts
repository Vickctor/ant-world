import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V19_TO_V20 } from '@infrastructure/persistence/migrations/v19ToV20';
import { V20_TO_V21 } from '@infrastructure/persistence/migrations/v20ToV21';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 19 wrote it: no favourites, and a watch that had not met the queen. */
function asVersion19(save: SaveGame): unknown {
  const raw = structuredClone(save) as unknown as {
    world: { colony: { ants: Record<string, unknown>[]; departed: Record<string, unknown>[] } };
    chronicle: { watch: Record<string, unknown>; gauges?: unknown };
  };
  for (const ant of raw.world.colony.ants) delete ant.favourite;
  for (const ant of raw.world.colony.departed) delete ant.favourite;
  delete raw.chronicle.watch.queenMark;
  delete raw.chronicle.watch.queenWeak;
  delete raw.chronicle.gauges;
  return raw;
}

describe('V19_TO_V20', () => {
  it('is the step from version 19 to 20, the 19th of the chain', () => {
    expect([V19_TO_V20.from, V19_TO_V20.to]).toEqual([19, 20]);
    expect(MIGRATIONS[18]).toBe(V19_TO_V20);
  });

  it('stars nobody, meets the queen anew, and leaves anything else alone', () => {
    const game = {
      config: { seed: 3 },
      world: { colony: { ants: [{ id: 1 }], departed: [{ id: 2 }] } },
      chronicle: { watch: { peak: 10 } },
    };
    const before = structuredClone(game);
    expect(V19_TO_V20.migrate(game)).toEqual({
      config: { seed: 3 },
      world: {
        colony: { ants: [{ id: 1, favourite: false }], departed: [{ id: 2, favourite: false }] },
      },
      chronicle: { watch: { peak: 10, queenMark: null, queenWeak: false } },
    });
    expect(game).toEqual(before);
    expect(V19_TO_V20.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V19_TO_V20.migrate(19)).toBe(19);
  });

  it('turns a version 19 save into one the schema check accepts', () => {
    const old = asVersion19(sampleSave());
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const state = hydrate(parseSaveGame(V20_TO_V21.migrate(V19_TO_V20.migrate(old)), MATERIALS));
    expect(state.colony?.population.agents.some((ant) => ant.favourite)).toBe(false);
    expect(state.chronicle.watch.queenMark).toBeNull();
  });
});
