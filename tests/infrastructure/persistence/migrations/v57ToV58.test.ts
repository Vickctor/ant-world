import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V57_TO_V58 } from '@infrastructure/persistence/migrations/v57ToV58';
import { describe, expect, it } from 'vitest';

describe('V57_TO_V58', () => {
  it('is the step from version 57 to 58, and the last of the chain', () => {
    expect([V57_TO_V58.from, V57_TO_V58.to]).toEqual([57, 58]);
    expect(MIGRATIONS.at(-1)).toBe(V57_TO_V58);
  });

  it('adds no feast to the storyteller, and keeps the rest', () => {
    const raw = { config: { seed: 4 }, world: { story: { nextDay: 9, last: 'quiet' }, nest: 1 } };
    expect(V57_TO_V58.migrate(raw)).toEqual({
      config: { seed: 4 },
      world: { story: { nextDay: 9, last: 'quiet', feast: null }, nest: 1 },
    });
  });

  it('leaves a save without a storyteller as it was, and junk alone', () => {
    const raw = { world: { story: null } };
    expect(V57_TO_V58.migrate(raw)).toBe(raw);
    expect(V57_TO_V58.migrate(null)).toBeNull();
  });
});
