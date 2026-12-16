import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V32_TO_V33 } from '@infrastructure/persistence/migrations/v32ToV33';
import { describe, expect, it } from 'vitest';

describe('V32_TO_V33', () => {
  it('is the step from version 32 to 33, and the last of the chain', () => {
    expect([V32_TO_V33.from, V32_TO_V33.to]).toEqual([32, 33]);
    expect(MIGRATIONS.at(-1)).toBe(V32_TO_V33);
  });

  it('gives the older garden whole insects, squads that hunt nothing and nobody hurt', () => {
    const migrated = V32_TO_V33.migrate({
      world: { prey: { lastSlot: 4, items: [{ id: 32, kind: 'nymph' }] }, food: null },
      directives: { squads: [{ slot: 1, item: 5, ants: [2, 3, 9] }], shift: null },
      chronicle: { lastAbsence: { departed: { age: 2 }, hatched: 1 }, entries: [] },
      config: 1,
    });
    const whole = { vigour: 1, tiredMs: 0, harm: 0, strain: 0, hurts: 0, escapes: 0 };
    const noHunt = { prey: null, sent: 3, attacking: false, waitedMs: 0 };
    expect(migrated).toEqual({
      world: {
        prey: { lastSlot: 4, items: [{ id: 32, kind: 'nymph', ...whole, bolting: false }] },
        food: null,
      },
      directives: {
        squads: [{ slot: 1, item: 5, ants: [2, 3, 9], ...noHunt }],
        shift: null,
        hurt: [],
      },
      chronicle: { lastAbsence: { departed: { age: 2, fight: 0 }, hatched: 1 }, entries: [] },
      config: 1,
    });
  });

  it('leaves a game without them, and odd data, to the check', () => {
    const bare = { world: { prey: null }, directives: null, chronicle: { lastAbsence: null } };
    expect(V32_TO_V33.migrate(bare)).toEqual(bare);
    expect(V32_TO_V33.migrate(30)).toBe(30);
  });
});
