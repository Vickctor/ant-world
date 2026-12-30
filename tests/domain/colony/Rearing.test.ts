import { Rearing, type SavedRearing } from '@domain/colony/Rearing';
import { describe, expect, it } from 'vitest';

const saved = (over: Partial<SavedRearing>): SavedRearing => ({
  ...{ pace: 'usual', soldiers: 'workers', soldierCredit: 0 },
  ...{ queenFirst: false, escort: 0, ...over },
});

describe('Rearing', () => {
  it('gives small cohorts their share too: the rest is carried over', () => {
    const rearing = new Rearing();
    const settled = Array.from({ length: 8 }, () => rearing.settle(1, 0.25));
    expect(settled).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('never settles more soldiers than larvae', () => {
    expect(new Rearing(saved({ soldierCredit: 0.9 })).settle(3, 1)).toBe(3);
  });

  it('keeps the direction and the credit in the save', () => {
    const rearing = new Rearing(saved({ soldiers: 'many', soldierCredit: 0.5 }));
    expect(rearing.asBefore).toBe(false);
    expect(new Rearing(rearing.data()).data()).toEqual(rearing.data());
    expect(new Rearing().asBefore).toBe(true);
    const cared = new Rearing(saved({ queenFirst: true, escort: 3 }));
    expect(cared.asBefore).toBe(false);
    expect(cared.data()).toEqual(saved({ queenFirst: true, escort: 3 }));
  });

  it('refuses a bad save', () => {
    expect(() => new Rearing(saved({ soldiers: 'all' as 'many' }))).toThrow(RangeError);
    expect(() => new Rearing(saved({ soldierCredit: 1 }))).toThrow(RangeError);
    expect(() => new Rearing(saved({ escort: 7 }))).toThrow(RangeError);
  });
});
