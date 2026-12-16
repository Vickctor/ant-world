import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V33_TO_V34 } from '@infrastructure/persistence/migrations/v33ToV34';
import { describe, expect, it } from 'vitest';

describe('V33_TO_V34', () => {
  it('is the step from version 33 to 34, and the last of the chain', () => {
    expect([V33_TO_V34.from, V33_TO_V34.to]).toEqual([33, 34]);
    expect(MIGRATIONS.at(-1)).toBe(V33_TO_V34);
  });

  it('gives the older garden a spider yet to come, and no alarm', () => {
    const migrated = V33_TO_V34.migrate({
      world: { prey: { lastSlot: 4, items: [{ id: 32, arrivesAt: 500 }] }, food: null },
      directives: { squads: [], shift: null },
      chronicle: { lastAbsence: { departed: { age: 2, fight: 1 }, hatched: 1 }, entries: [] },
      config: 1,
    });
    const fed = { meals: 0, mealUntil: 500, hungryAt: 500 };
    expect(migrated).toEqual({
      world: {
        prey: { lastSlot: 4, spiderDay: null, items: [{ id: 32, arrivesAt: 500, ...fed }] },
        food: null,
      },
      directives: { squads: [], shift: null, alarm: null },
      chronicle: {
        lastAbsence: { departed: { age: 2, fight: 1, spider: 0 }, hatched: 1 },
        entries: [],
      },
      config: 1,
    });
  });

  it('leaves a game without them, and odd data, to the check', () => {
    const bare = { world: { prey: null }, directives: null, chronicle: { lastAbsence: null } };
    expect(V33_TO_V34.migrate(bare)).toEqual(bare);
    expect(V33_TO_V34.migrate(30)).toBe(30);
  });
});
