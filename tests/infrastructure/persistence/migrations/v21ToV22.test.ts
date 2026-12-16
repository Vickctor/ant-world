import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import type { SaveGame } from '@domain/sim/SaveGame';
import { SaveFormatError } from '@domain/sim/saveFields';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V21_TO_V22 } from '@infrastructure/persistence/migrations/v21ToV22';
import { V24_TO_V25 } from '@infrastructure/persistence/migrations/v24ToV25';
import { V28_TO_V29 } from '@infrastructure/persistence/migrations/v28ToV29';
import { V29_TO_V30 } from '@infrastructure/persistence/migrations/v29ToV30';
import { V30_TO_V31 } from '@infrastructure/persistence/migrations/v30ToV31';
import { V37_TO_V38 } from '@infrastructure/persistence/migrations/v37ToV38';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

const REST = { scout: 5, nurse: 35, reserve: 30 };

/** `save` as version 21 wrote it: the split of the outside work only. */
function asVersion21(save: SaveGame, forage: number, tend: number, clean: number): unknown {
  const raw = structuredClone(save) as unknown as { directives: { workShares: unknown } };
  raw.directives.workShares = { forage, tend, clean };
  return raw;
}

const shares = (forage: number, tend: number, clean: number) =>
  (
    V21_TO_V22.migrate({ directives: { workShares: { forage, tend, clean } } }) as {
      directives: { workShares: unknown };
    }
  ).directives.workShares;

describe('V21_TO_V22', () => {
  it('is the step from version 21 to 22', () => {
    expect([V21_TO_V22.from, V21_TO_V22.to]).toEqual([21, 22]);
    expect(MIGRATIONS).toContain(V21_TO_V22);
  });

  it('keeps the outside works’ ratio within 30%, and gives the rest a new game’s shares', () => {
    expect(shares(50, 30, 20)).toEqual({ forage: 15, tend: 9, clean: 6, ...REST });
    expect(shares(40, 40, 20)).toEqual({ forage: 12, tend: 12, clean: 6, ...REST });
    expect(shares(100, 0, 0)).toEqual({ forage: 30, tend: 0, clean: 0, ...REST });
    // A share above 0% keeps at least 1%.
    expect(shares(1, 0, 99)).toEqual({ forage: 1, tend: 0, clean: 29, ...REST });
    expect(shares(12, 43, 45)).toEqual({ forage: 4, tend: 13, clean: 13, ...REST });
  });

  it('leaves a game without directives alone', () => {
    expect(V21_TO_V22.migrate({ directives: null })).toEqual({ directives: null });
    expect(V21_TO_V22.migrate(21)).toBe(21);
  });

  it('turns a version 21 save into one the schema check accepts', () => {
    const old = asVersion21(sampleSave(), 60, 40, 0);
    expect(() => parseSaveGame(structuredClone(old), MATERIALS)).toThrow(SaveFormatError);
    // Digging came later (schema 25, M3-01): the save gets it at 0%.
    const state = hydrate(
      parseSaveGame(
        V37_TO_V38.migrate(
          V30_TO_V31.migrate(
            V29_TO_V30.migrate(V28_TO_V29.migrate(V24_TO_V25.migrate(V21_TO_V22.migrate(old)))),
          ),
        ),
        MATERIALS,
      ),
    );
    expect(state.shares?.ratio()).toEqual({
      ...{ forage: 18, tend: 12, clean: 0, dig: 0, guard: 0 },
      ...REST,
    });
  });
});
