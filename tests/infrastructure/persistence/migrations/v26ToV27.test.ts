import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V26_TO_V27 } from '@infrastructure/persistence/migrations/v26ToV27';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

type RawSave = { world: Record<string, unknown> };

describe('V26_TO_V27', () => {
  it('is the step from version 26 to 27, and the last of the chain', () => {
    expect([V26_TO_V27.from, V26_TO_V27.to]).toEqual([26, 27]);
    expect(MIGRATIONS.at(-1)).toBe(V26_TO_V27);
  });

  it('keeps a version 26 game’s marks as plain rectangles, and no chamber dug', () => {
    const raw = structuredClone(sampleSave()) as unknown as RawSave;
    delete raw.world.zones;
    raw.world.digging = {
      nextId: 2,
      marks: [{ id: 1, x0: 2, y0: 3, x1: 5, y1: 6 }],
      begun: [],
      moundMm3: 0,
    };
    const migrated = V26_TO_V27.migrate(raw) as RawSave;
    expect(migrated.world.zones).toEqual(raw.world.colony == null ? null : []);
    const state = hydrate(parseSaveGame(migrated, MATERIALS));
    expect(state.digging?.marks[0]?.purpose).toBeNull();
  });

  it('leaves what is no save alone', () => {
    expect(V26_TO_V27.migrate(null)).toBeNull();
    expect(V26_TO_V27.migrate({ world: 3 })).toEqual({ world: 3 });
  });
});
