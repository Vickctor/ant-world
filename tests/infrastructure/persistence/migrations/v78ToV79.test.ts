import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V78_TO_V79 } from '@infrastructure/persistence/migrations/v78ToV79';
import { describe, expect, it } from 'vitest';

describe('V78_TO_V79', () => {
  it('is the step from version 78 to 79, in the chain', () => {
    expect([V78_TO_V79.from, V78_TO_V79.to]).toEqual([78, 79]);
    expect(MIGRATIONS).toContain(V78_TO_V79);
  });

  it('counts no loss to a toad or a lizard in the last absence', () => {
    const raw = { world: 1, chronicle: { lastAbsence: { departed: { age: 2 } }, lines: [] } };
    expect(V78_TO_V79.migrate(raw)).toEqual({
      world: 1,
      chronicle: { lastAbsence: { departed: { age: 2, toad: 0, lizard: 0 } }, lines: [] },
    });
  });

  it('leaves a save with no absence, and junk, alone', () => {
    const raw = { chronicle: { lastAbsence: null } };
    expect(V78_TO_V79.migrate(raw)).toBe(raw);
    expect(V78_TO_V79.migrate(null)).toBeNull();
  });
});
