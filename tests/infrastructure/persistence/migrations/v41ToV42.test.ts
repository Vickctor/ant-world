import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V41_TO_V42 } from '@infrastructure/persistence/migrations/v41ToV42';
import { describe, expect, it } from 'vitest';

describe('V41_TO_V42', () => {
  it('is the step from version 41 to 42, and the last of the chain', () => {
    expect([V41_TO_V42.from, V41_TO_V42.to]).toEqual([41, 42]);
    expect(MIGRATIONS.at(-1)).toBe(V41_TO_V42);
  });

  it('says an older game’s nest began ready dug', () => {
    const old = { config: { seed: 7, difficulty: 'normal', colonyName: 'Mohavár' }, world: {} };
    expect(V41_TO_V42.migrate(old)).toEqual({
      config: { seed: 7, difficulty: 'normal', colonyName: 'Mohavár', nest: 'ready' },
      world: {},
    });
  });

  it('leaves what is not a save alone', () => {
    expect(V41_TO_V42.migrate(41)).toBe(41);
    expect(V41_TO_V42.migrate({ config: null })).toEqual({ config: null });
  });
});
