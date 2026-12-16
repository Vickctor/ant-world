import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V34_TO_V35 } from '@infrastructure/persistence/migrations/v34ToV35';
import { describe, expect, it } from 'vitest';

describe('V34_TO_V35', () => {
  it('is the step from version 34 to 35, and the last of the chain', () => {
    expect([V34_TO_V35.from, V34_TO_V35.to]).toEqual([34, 35]);
    expect(MIGRATIONS.at(-1)).toBe(V34_TO_V35);
  });

  it('gives an older colony no mission yet, and no point', () => {
    const missions = { slots: [], recent: [], done: 0, seen: 0, swappedAt: null, points: 0 };
    expect(V34_TO_V35.migrate({ progress: { stamps: 1 }, config: 2 })).toEqual({
      progress: { stamps: 1, missions },
      config: 2,
    });
  });

  it('leaves a game without a colony, and odd data, to the check', () => {
    expect(V34_TO_V35.migrate({ progress: null })).toEqual({ progress: null });
    expect(V34_TO_V35.migrate(30)).toBe(30);
  });
});
