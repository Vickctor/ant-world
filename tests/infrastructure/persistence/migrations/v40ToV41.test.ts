import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V40_TO_V41 } from '@infrastructure/persistence/migrations/v40ToV41';
import { describe, expect, it } from 'vitest';

const LIFE = { loads: 3, milkings: 0, feedings: 1, cleanings: 2, outsideMs: 9 };

describe('V40_TO_V41', () => {
  it('is the step from version 40 to 41, and the last of the chain', () => {
    expect([V40_TO_V41.from, V40_TO_V41.to]).toEqual([40, 41]);
    expect(MIGRATIONS.at(-1)).toBe(V40_TO_V41);
  });

  it('starts every ant’s count of pellets, the gone ones’ too, from none', () => {
    const old = {
      world: { colony: { ants: [{ id: 1, life: LIFE }], departed: [{ id: 2, life: LIFE }] } },
      chronicle: { lastAbsence: null },
    };
    expect(V40_TO_V41.migrate(old)).toEqual({
      world: {
        colony: {
          ants: [{ id: 1, life: { ...LIFE, pellets: 0 } }],
          departed: [{ id: 2, life: { ...LIFE, pellets: 0 } }],
        },
      },
      chronicle: { lastAbsence: null },
    });
  });

  it('gives the latest absence’s summary nothing dug', () => {
    const old = { world: { colony: null }, chronicle: { lastAbsence: { seen: true } } };
    expect(V40_TO_V41.migrate(old)).toEqual({
      world: { colony: null },
      chronicle: { lastAbsence: { seen: true, dug: [], soilMm3: 0 } },
    });
  });

  it('leaves what is not a save alone', () => {
    expect(V40_TO_V41.migrate(40)).toBe(40);
  });
});
