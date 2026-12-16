import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V29_TO_V30 } from '@infrastructure/persistence/migrations/v29ToV30';
import { describe, expect, it } from 'vitest';
import { outsideSplit } from '../../../support/shares';

describe('V29_TO_V30', () => {
  it('is the step from version 29 to 30, and the last of the chain', () => {
    expect([V29_TO_V30.from, V29_TO_V30.to]).toEqual([29, 30]);
    expect(MIGRATIONS.at(-1)).toBe(V29_TO_V30);
  });

  it('runs no rally in an older game, and keeps the rest', () => {
    const directives = { workShares: outsideSplit(40, 40, 20), crew: null, shift: null };
    expect(V29_TO_V30.migrate({ directives })).toEqual({
      directives: { ...directives, rally: null },
    });
  });

  it('leaves a game without directives alone', () => {
    expect(V29_TO_V30.migrate({ directives: null })).toEqual({ directives: null });
    expect(V29_TO_V30.migrate(29)).toBe(29);
  });
});
