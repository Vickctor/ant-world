import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V63_TO_V64 } from '@infrastructure/persistence/migrations/v63ToV64';
import { describe, expect, it } from 'vitest';

describe('V63_TO_V64', () => {
  it('gives no squad a leader, and no life any task led', () => {
    expect([V63_TO_V64.from, V63_TO_V64.to]).toEqual([63, 64]);
    expect(MIGRATIONS).toContain(V63_TO_V64);
    const raw = {
      world: { colony: { ants: [{ id: 1, life: { loads: 2 } }], departed: [] } },
      directives: { squads: [{ slot: 1 }] },
    };
    expect(V63_TO_V64.migrate(raw)).toEqual({
      world: { colony: { ants: [{ id: 1, life: { loads: 2, led: 0 } }], departed: [] } },
      directives: { squads: [{ slot: 1, leader: null }] },
    });
  });

  it('leaves odd data to the check', () => {
    expect(V63_TO_V64.migrate({ world: { colony: null }, directives: null })).toEqual({
      world: { colony: null },
      directives: null,
    });
    expect(V63_TO_V64.migrate(null)).toBeNull();
  });
});
