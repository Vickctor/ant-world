import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V61_TO_V62 } from '@infrastructure/persistence/migrations/v61ToV62';
import { describe, expect, it } from 'vitest';

describe('V61_TO_V62', () => {
  it('is the step from version 61 to 62 in the chain', () => {
    expect([V61_TO_V62.from, V61_TO_V62.to]).toEqual([61, 62]);
    expect(MIGRATIONS).toContain(V61_TO_V62);
  });

  it('feeds an older colony in full, with no winter chamber picked', () => {
    const raw = {
      world: { colony: { nextAntId: 3 } },
      directives: { seal: { phase: 'open' } },
    };
    expect(V61_TO_V62.migrate(raw)).toEqual({
      world: { colony: { nextAntId: 3, ration: 'full', winterChoice: null } },
      directives: { seal: { phase: 'open', forWinter: false } },
    });
  });

  it('leaves a game without a colony, and junk, alone', () => {
    expect(V61_TO_V62.migrate({ world: { colony: null }, directives: null })).toEqual({
      world: { colony: null },
      directives: null,
    });
    expect(V61_TO_V62.migrate(null)).toBeNull();
  });
});
