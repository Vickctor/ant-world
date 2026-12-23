import { RATION_BALANCE } from '@content/balance/ration';
import { isRationLevel, Rationing } from '@domain/colony/Rationing';
import { describe, expect, it } from 'vitest';

describe('Rationing', () => {
  it('starts full and scales the food, the laying and the pace by its level', () => {
    const rationing = new Rationing();
    expect([rationing.level, rationing.food, rationing.laying, rationing.pace]).toEqual([
      'full',
      1,
      1,
      1,
    ]);
    rationing.level = 'lean';
    expect([rationing.food, rationing.laying, rationing.pace]).toEqual([
      RATION_BALANCE.lean.food,
      RATION_BALANCE.lean.laying,
      RATION_BALANCE.lean.pace,
    ]);
  });

  it('knows its levels only', () => {
    expect(isRationLevel('thrifty')).toBe(true);
    expect(isRationLevel('nothing')).toBe(false);
    expect(() => new Rationing('nothing' as never)).toThrow(RangeError);
  });
});
