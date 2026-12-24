import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V71_TO_V72 } from '@infrastructure/persistence/migrations/v71ToV72';
import { describe, expect, it } from 'vitest';

describe('V71_TO_V72', () => {
  it('gives an older game trails without roofs, and builders who never built', () => {
    expect([V71_TO_V72.from, V71_TO_V72.to]).toEqual([71, 72]);
    expect(MIGRATIONS).toContain(V71_TO_V72);
    const old = {
      directives: { trails: [{ slot: 2, strength: 0.5 }] },
      world: { labor: { trips: { dig: { meanMs: 5, count: 1 } } } },
    };
    expect(V71_TO_V72.migrate(old)).toEqual({
      directives: { trails: [{ slot: 2, strength: 0.5, roof: null }] },
      world: {
        labor: { trips: { dig: { meanMs: 5, count: 1 }, build: { meanMs: 0, count: 0 } } },
      },
    });
  });

  it('leaves a game without them, and odd data, alone', () => {
    const none = { directives: null, world: { labor: null } };
    expect(V71_TO_V72.migrate(none)).toEqual(none);
    expect(V71_TO_V72.migrate(null)).toBeNull();
  });
});
