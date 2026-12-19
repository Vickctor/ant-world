import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V48_TO_V49 } from '@infrastructure/persistence/migrations/v48ToV49';
import { describe, expect, it } from 'vitest';

describe('V48_TO_V49', () => {
  it('is the step from version 48 to 49, and the last of the chain', () => {
    expect([V48_TO_V49.from, V48_TO_V49.to]).toEqual([48, 49]);
    expect(MIGRATIONS.at(-1)).toBe(V48_TO_V49);
  });

  it('gives the sight no explored region beyond the 2 m forest, keeping the rest', () => {
    const sight = { begun: true, walked: [5, 0], food: [3], prey: [] };
    const out = V48_TO_V49.migrate({ config: {}, world: { sight } }) as {
      world: { sight: unknown };
    };
    expect(out.world.sight).toEqual({ ...sight, far: '' });
  });

  it('leaves a save without sight as it is', () => {
    const raw = { config: {}, world: { sight: null } };
    expect(V48_TO_V49.migrate(raw)).toEqual(raw);
  });
});
