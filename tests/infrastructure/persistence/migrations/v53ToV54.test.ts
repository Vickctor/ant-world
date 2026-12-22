import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V53_TO_V54 } from '@infrastructure/persistence/migrations/v53ToV54';
import { describe, expect, it } from 'vitest';

describe('V53_TO_V54', () => {
  it('is the step from version 53 to 54, and the last of the chain', () => {
    expect([V53_TO_V54.from, V53_TO_V54.to]).toEqual([53, 54]);
    expect(MIGRATIONS.at(-2)).toBe(V53_TO_V54);
  });

  it('adds no chitin to the treasury, keeping what it holds', () => {
    const colony = { nextAntId: 4, treasury: { resin: 17.5, needles: 4, violetSeed: 1.5 } };
    const out = V53_TO_V54.migrate({ config: {}, world: { colony } });
    expect(out).toEqual({
      config: {},
      world: { colony: { ...colony, treasury: { ...colony.treasury, chitin: 0 } } },
    });
  });

  it('leaves a save without a colony as it is', () => {
    const raw = { config: {}, world: { colony: null } };
    expect(V53_TO_V54.migrate(raw)).toEqual(raw);
  });
});
