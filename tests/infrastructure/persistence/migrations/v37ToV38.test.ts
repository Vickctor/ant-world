import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V37_TO_V38 } from '@infrastructure/persistence/migrations/v37ToV38';
import { describe, expect, it } from 'vitest';

describe('V37_TO_V38', () => {
  it('is the step from version 37 to 38, and the last of the chain', () => {
    expect([V37_TO_V38.from, V37_TO_V38.to]).toEqual([37, 38]);
    expect(MIGRATIONS.at(-1)).toBe(V37_TO_V38);
  });

  it('gives an older colony no guards and no posts', () => {
    const guard = { posts: [], called: [] };
    const old = { directives: { workShares: { forage: 4 }, crew: { forage: 2 }, trails: [] } };
    expect(V37_TO_V38.migrate(old)).toEqual({
      directives: {
        ...{ workShares: { forage: 4, guard: 0 }, crew: { forage: 2, guard: 0 }, trails: [] },
        guard,
      },
    });
    // A split not counted out yet stays so.
    expect(V37_TO_V38.migrate({ directives: { workShares: {}, crew: null } })).toEqual({
      directives: { workShares: { guard: 0 }, crew: null, guard },
    });
  });

  it('leaves a game without a colony and odd data alone', () => {
    expect(V37_TO_V38.migrate({ directives: null })).toEqual({ directives: null });
    expect(V37_TO_V38.migrate(30)).toBe(30);
  });
});
