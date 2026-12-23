import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V56_TO_V57 } from '@infrastructure/persistence/migrations/v56ToV57';
import { describe, expect, it } from 'vitest';

describe('V56_TO_V57', () => {
  it('is the step from version 56 to 57, and the last of the chain', () => {
    expect([V56_TO_V57.from, V56_TO_V57.to]).toEqual([56, 57]);
    expect(MIGRATIONS.at(-1)).toBe(V56_TO_V57);
  });

  it('starts the storyteller afresh, with no storm and nobody drowned', () => {
    const raw = {
      config: { seed: 4 },
      world: { weather: { slot: 7, kind: 'rain' }, nest: null },
      chronicle: { lastAbsence: { departed: { age: 2, spider: 1 } }, entries: [] },
    };
    expect(V56_TO_V57.migrate(raw)).toEqual({
      config: { seed: 4 },
      world: { weather: { slot: 7, kind: 'rain', storm: null }, nest: null, story: null },
      chronicle: { lastAbsence: { departed: { age: 2, spider: 1, flood: 0 } }, entries: [] },
    });
  });

  it('leaves a save without weather or absence otherwise as it was, and junk alone', () => {
    const raw = { world: { weather: null }, chronicle: { lastAbsence: null } };
    expect(V56_TO_V57.migrate(raw)).toEqual({
      world: { weather: null, story: null },
      chronicle: { lastAbsence: null },
    });
    expect(V56_TO_V57.migrate(null)).toBeNull();
  });
});
