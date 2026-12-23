import { V54_TO_V55 } from '@infrastructure/persistence/migrations/v54ToV55';
import { describe, expect, it } from 'vitest';

describe('V54_TO_V55', () => {
  it('is the step from version 54 to 55', () => {
    expect([V54_TO_V55.from, V54_TO_V55.to]).toEqual([54, 55]);
  });

  it('keeps the queen laying at the usual pace, and the colony as it was', () => {
    const colony = { nextAntId: 4, treasury: { resin: 17.5 } };
    expect(V54_TO_V55.migrate({ config: {}, world: { colony } })).toEqual({
      config: {},
      world: { colony: { ...colony, rearing: { pace: 'usual' } } },
    });
  });

  it('leaves a save without a colony as it is', () => {
    const raw = { config: {}, world: { colony: null } };
    expect(V54_TO_V55.migrate(raw)).toEqual(raw);
  });
});
