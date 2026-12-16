import { hydrate } from '@domain/sim/hydrate';
import { parseSaveGame } from '@domain/sim/parseSaveGame';
import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V25_TO_V26 } from '@infrastructure/persistence/migrations/v25ToV26';
import { describe, expect, it } from 'vitest';
import { sampleSave } from '../../../support/saveFixtures';
import { MATERIALS } from '../../../support/soilFixtures';

describe('V25_TO_V26', () => {
  it('is the step from version 25 to 26, and the last of the chain', () => {
    expect([V25_TO_V26.from, V25_TO_V26.to]).toEqual([25, 26]);
    expect(MIGRATIONS.at(-1)).toBe(V25_TO_V26);
  });

  it('gives a version 25 garden the blueprint’s ground, raised nowhere', () => {
    const raw = structuredClone(sampleSave()) as unknown as { world: Record<string, unknown> };
    delete raw.world.mound;
    const migrated = V25_TO_V26.migrate(raw) as { world: Record<string, unknown> };
    expect(migrated.world.mound).toBeNull();
    const state = hydrate(parseSaveGame(migrated, MATERIALS));
    expect(state.mound).toBeNull();
  });

  it('leaves what is no save alone', () => {
    expect(V25_TO_V26.migrate(null)).toBeNull();
    expect(V25_TO_V26.migrate({ world: 3 })).toEqual({ world: 3 });
  });
});
