import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V39_TO_V40 } from '@infrastructure/persistence/migrations/v39ToV40';
import { describe, expect, it } from 'vitest';

describe('V39_TO_V40', () => {
  it('is the step from version 39 to 40, and the last of the chain', () => {
    expect([V39_TO_V40.from, V39_TO_V40.to]).toEqual([39, 40]);
    expect(MIGRATIONS.at(-1)).toBe(V39_TO_V40);
  });

  it('gives an older colony no rescue, its own seal and the upgrade not begun', () => {
    const seal = { phase: 'sealed', sinceMs: 5, fillFromMs: null };
    const old = {
      directives: { trails: [], seal },
      world: { colony: { projects: { building: null, progress: { sunChamber: 1 } } } },
    };
    expect(V39_TO_V40.migrate(old)).toEqual({
      directives: {
        trails: [],
        seal: { ...seal, byColony: false, autoOff: false, heldOff: false, rainSealed: false },
        rescue: null,
      },
      world: {
        colony: { projects: { building: null, progress: { sunChamber: 1, autoSeal: 0 } } },
      },
    });
  });

  it('leaves a game without a colony and odd data alone', () => {
    expect(V39_TO_V40.migrate({ directives: null, world: { colony: null } })).toEqual({
      directives: null,
      world: { colony: null },
    });
    expect(V39_TO_V40.migrate(39)).toBe(39);
  });
});
