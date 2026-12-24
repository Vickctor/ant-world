import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V68_TO_V69 } from '@infrastructure/persistence/migrations/v68ToV69';
import { describe, expect, it } from 'vitest';

describe('V68_TO_V69', () => {
  it('gives an older game no rules, in the colony and in its last absence', () => {
    expect([V68_TO_V69.from, V68_TO_V69.to]).toEqual([68, 69]);
    expect(MIGRATIONS).toContain(V68_TO_V69);
    const old = { directives: { alarm: null }, chronicle: { lastAbsence: { toWall: 1 } } };
    expect(V68_TO_V69.migrate(old)).toEqual({
      directives: { alarm: null, rules: [] },
      chronicle: { lastAbsence: { toWall: 1, rules: [] } },
    });
  });

  it('leaves a game without a colony or an absence, and odd data, as they are', () => {
    const bare = { directives: null, chronicle: { lastAbsence: null } };
    expect(V68_TO_V69.migrate(bare)).toEqual(bare);
    expect(V68_TO_V69.migrate(null)).toBeNull();
  });
});
