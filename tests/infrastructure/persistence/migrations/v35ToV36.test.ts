import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V35_TO_V36 } from '@infrastructure/persistence/migrations/v35ToV36';
import { describe, expect, it } from 'vitest';

describe('V35_TO_V36', () => {
  it('is the step from version 35 to 36, and the last of the chain', () => {
    expect([V35_TO_V36.from, V35_TO_V36.to]).toEqual([35, 36]);
    expect(MIGRATIONS.at(-1)).toBe(V35_TO_V36);
  });

  it('leaves what the colony saw open, for the game to give it all', () => {
    expect(V35_TO_V36.migrate({ world: { prey: null }, config: 2 })).toEqual({
      world: { prey: null, sight: null },
      config: 2,
    });
  });

  it('leaves odd data to the check', () => {
    expect(V35_TO_V36.migrate({ world: null })).toEqual({ world: null });
    expect(V35_TO_V36.migrate(30)).toBe(30);
  });
});
