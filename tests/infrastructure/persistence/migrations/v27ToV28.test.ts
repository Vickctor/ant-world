import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V27_TO_V28 } from '@infrastructure/persistence/migrations/v27ToV28';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

/** `save` as version 27 wrote it: no barn and no sun chamber upgrades. */
function asVersion27(save: SaveGame): unknown {
  const raw = structuredClone(save) as unknown as {
    world: { colony: { projects: { progress: { aphidBarn?: number; sunChamber?: number } } } };
  };
  delete raw.world.colony.projects.progress.aphidBarn;
  delete raw.world.colony.projects.progress.sunChamber;
  return raw;
}

describe('V27_TO_V28', () => {
  it('is the step from version 27 to 28, and the last of the chain', () => {
    expect([V27_TO_V28.from, V27_TO_V28.to]).toEqual([27, 28]);
    expect(MIGRATIONS.at(-1)).toBe(V27_TO_V28);
  });

  it('gives a version 27 colony the barn and the sun chamber not begun, its other upgrades kept', () => {
    const save = sampleSave();
    const old = asVersion27(save);
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    const state = hydrate(parseSaveGame(V27_TO_V28.migrate(old), MATERIALS));
    expect(state.colony?.projects.progressOf('aphidBarn')).toBe(0);
    expect(state.colony?.projects.progressOf('sunChamber')).toBe(0);
    expect(state.colony?.projects.data()).toEqual(save.world.colony?.projects);
  });

  it('leaves a game without a colony alone', () => {
    expect(V27_TO_V28.migrate({ world: { colony: null } })).toEqual({ world: { colony: null } });
    expect(V27_TO_V28.migrate(27)).toBe(27);
  });
});
