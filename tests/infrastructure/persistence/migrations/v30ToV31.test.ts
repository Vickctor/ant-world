import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V30_TO_V31 } from '@infrastructure/persistence/migrations/v30ToV31';
import { describe, expect, it } from 'vitest';
import { outsideSplit } from '../../../support/shares';

const directives = { workShares: outsideSplit(40, 40, 20), crew: null, shift: null };
const RALLY = { x: 4, z: -8, radiusMm: 25, item: 7, ants: [3, 9], loads: 2 };

describe('V30_TO_V31', () => {
  it('is the step from version 30 to 31, and the last of the chain', () => {
    expect([V30_TO_V31.from, V30_TO_V31.to]).toEqual([30, 31]);
    expect(MIGRATIONS.at(-1)).toBe(V30_TO_V31);
  });

  it('makes a running rally the first squad, without its hour', () => {
    const old = { directives: { ...directives, rally: { ...RALLY, untilMs: 99 } } };
    expect(V30_TO_V31.migrate(old)).toEqual({
      directives: { ...directives, squads: [{ slot: 1, ...RALLY, awake: true }] },
    });
  });

  it('gives a game without a rally no squads, and leaves one without directives alone', () => {
    expect(V30_TO_V31.migrate({ directives: { ...directives, rally: null } })).toEqual({
      directives: { ...directives, squads: [] },
    });
    expect(V30_TO_V31.migrate({ directives: null })).toEqual({ directives: null });
    expect(V30_TO_V31.migrate(30)).toBe(30);
  });
});
