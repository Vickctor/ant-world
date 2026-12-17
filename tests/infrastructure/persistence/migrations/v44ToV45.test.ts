import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V44_TO_V45 } from '@infrastructure/persistence/migrations/v44ToV45';
import { describe, expect, it } from 'vitest';

describe('V44_TO_V45', () => {
  it('is the step from version 44 to 45, and the last of the chain', () => {
    expect([V44_TO_V45.from, V44_TO_V45.to]).toEqual([44, 45]);
    expect(MIGRATIONS.at(-1)).toBe(V44_TO_V45);
  });

  it('spares no ant from ageing yet, and owes no chilled young', () => {
    const old = {
      config: {},
      world: {
        colony: {
          ants: [{ id: 1, life: { loads: 2 } }],
          departed: [{ id: 2, life: { loads: 0 } }],
          hardship: { drowned: 0.5 },
        },
      },
    };
    expect(V44_TO_V45.migrate(old)).toEqual({
      config: {},
      world: {
        colony: {
          ants: [{ id: 1, life: { loads: 2, chillMs: 0 } }],
          departed: [{ id: 2, life: { loads: 0, chillMs: 0 } }],
          hardship: { drowned: 0.5, chilled: 0 },
        },
      },
    });
  });

  it('leaves a world without a colony as it is', () => {
    const old = { config: {}, world: { colony: null } };
    expect(V44_TO_V45.migrate(old)).toEqual(old);
  });
});
