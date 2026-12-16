import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V28_TO_V29 } from '@infrastructure/persistence/migrations/v28ToV29';
import { describe, expect, it } from 'vitest';
import { outsideSplit } from '../../../support/shares';

describe('V28_TO_V29', () => {
  it('is the step from version 28 to 29, and the last of the chain', () => {
    expect([V28_TO_V29.from, V28_TO_V29.to]).toEqual([28, 29]);
    expect(MIGRATIONS.at(-1)).toBe(V28_TO_V29);
  });

  it('keeps the percents as the ratio; the workers are counted at the first step', () => {
    const workShares = outsideSplit(40, 40, 20);
    expect(V28_TO_V29.migrate({ directives: { workShares, shift: null } })).toEqual({
      directives: { workShares, crew: null, shift: null },
    });
  });

  it('leaves a game without directives alone', () => {
    expect(V28_TO_V29.migrate({ directives: null })).toEqual({ directives: null });
    expect(V28_TO_V29.migrate(28)).toBe(28);
  });
});
