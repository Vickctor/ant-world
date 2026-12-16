import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V36_TO_V37 } from '@infrastructure/persistence/migrations/v36ToV37';
import { describe, expect, it } from 'vitest';

describe('V36_TO_V37', () => {
  it('is the step from version 36 to 37, and the last of the chain', () => {
    expect([V36_TO_V37.from, V36_TO_V37.to]).toEqual([36, 37]);
    expect(MIGRATIONS.at(-1)).toBe(V36_TO_V37);
  });

  it('gives an older colony no trails', () => {
    expect(V36_TO_V37.migrate({ directives: { squads: [] }, config: 2 })).toEqual({
      directives: { squads: [], trails: [] },
      config: 2,
    });
  });

  it('leaves a game without a colony and odd data alone', () => {
    expect(V36_TO_V37.migrate({ directives: null })).toEqual({ directives: null });
    expect(V36_TO_V37.migrate(30)).toBe(30);
  });
});
