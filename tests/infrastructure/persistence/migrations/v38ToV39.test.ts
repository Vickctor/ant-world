import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V38_TO_V39 } from '@infrastructure/persistence/migrations/v38ToV39';
import { describe, expect, it } from 'vitest';

describe('V38_TO_V39', () => {
  it('is the step from version 38 to 39, and the last of the chain', () => {
    expect([V38_TO_V39.from, V38_TO_V39.to]).toEqual([38, 39]);
    expect(MIGRATIONS.at(-1)).toBe(V38_TO_V39);
  });

  it('gives an older colony an open entrance, and nobody drowned', () => {
    const old = {
      directives: { trails: [] },
      world: { colony: { hardship: { broodMeals: 0.5 } }, food: null },
    };
    expect(V38_TO_V39.migrate(old)).toEqual({
      directives: { trails: [], seal: { phase: 'open', sinceMs: 0, fillFromMs: null } },
      world: { colony: { hardship: { broodMeals: 0.5, drowned: 0 } }, food: null },
    });
  });

  it('leaves a game without a colony and odd data alone', () => {
    expect(V38_TO_V39.migrate({ directives: null, world: { colony: null } })).toEqual({
      directives: null,
      world: { colony: null },
    });
    expect(V38_TO_V39.migrate(30)).toBe(30);
  });
});
