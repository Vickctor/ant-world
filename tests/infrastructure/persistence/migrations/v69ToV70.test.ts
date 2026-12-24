import { MIGRATIONS } from '@infrastructure/persistence/migrations';
import { V69_TO_V70 } from '@infrastructure/persistence/migrations/v69ToV70';
import { describe, expect, it } from 'vitest';

describe('V69_TO_V70', () => {
  it('gives an older garden rested foraging grounds, none chosen', () => {
    expect([V69_TO_V70.from, V69_TO_V70.to]).toEqual([69, 70]);
    expect(MIGRATIONS).toContain(V69_TO_V70);
    const old = { world: { marks: { nextId: 1, marks: [] } } };
    expect(V69_TO_V70.migrate(old)).toEqual({
      world: { marks: { nextId: 1, marks: [] }, grounds: { chosen: null, tired: [] } },
    });
  });

  it('leaves a game without a garden, and odd data, without them', () => {
    expect(V69_TO_V70.migrate({ world: { marks: null } })).toEqual({
      world: { marks: null, grounds: null },
    });
    expect(V69_TO_V70.migrate(null)).toBeNull();
  });
});
