import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V23_TO_V24 } from '@infrastructure/persistence/migrations/v23ToV24';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 23 wrote it: no aphid colony upgrade. */
function asVersion23(save: SaveGame): unknown {
  const raw = structuredClone(save) as unknown as {
    world: { colony: { projects: { progress: { aphidColony?: number } } } };
  };
  delete raw.world.colony.projects.progress.aphidColony;
  return raw;
}

describe('V23_TO_V24', () => {
  it('is the step from version 23 to 24, and the last of the chain', () => {
    expect([V23_TO_V24.from, V23_TO_V24.to]).toEqual([23, 24]);
    expect(MIGRATIONS.at(-1)).toBe(V23_TO_V24);
  });

  it('gives a version 23 colony the new aphid colony not begun, its other upgrades kept', () => {
    const save = sampleSave();
    const old = asVersion23(save);
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const state = hydrate(parseSaveGame(V23_TO_V24.migrate(old), MATERIALS));
    expect(state.colony?.projects.progressOf('aphidColony')).toBe(0);
    expect(state.colony?.projects.data()).toEqual(save.world.colony?.projects);
  });

  it('leaves a game without a colony alone', () => {
    expect(V23_TO_V24.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V23_TO_V24.migrate(23)).toBe(23);
  });
});
