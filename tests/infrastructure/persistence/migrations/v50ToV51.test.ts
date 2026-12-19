import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V50_TO_V51 } from '@infrastructure/persistence/migrations/v50ToV51';
import { describe, expect, it } from 'vitest';

describe('V50_TO_V51', () => {
  it('is the step from version 50 to 51, and the last of the chain', () => {
    expect([V50_TO_V51.from, V50_TO_V51.to]).toEqual([50, 51]);
    expect(MIGRATIONS.at(-1)).toBe(V50_TO_V51);
  });

  it('lends no fine grid yet, keeping the ants', () => {
    const labor = { nextJobId: 1, jobs: [], ants: [{ id: 4 }] };
    const out = V50_TO_V51.migrate({ config: {}, world: { labor } }) as {
      world: { labor: unknown };
    };
    expect(out.world.labor).toEqual({ ...labor, fine: [] });
  });

  it('leaves a save without work as it is', () => {
    const raw = { config: {}, world: { labor: null } };
    expect(V50_TO_V51.migrate(raw)).toEqual(raw);
  });
});
