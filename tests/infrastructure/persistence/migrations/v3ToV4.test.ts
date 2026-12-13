import { V3_TO_V4 } from '@infrastructure/persistence/migrations/v3ToV4';
import { describe, expect, it } from 'vitest';

describe('V3_TO_V4', () => {
  it('runs the garden on the wall time, with no accelerator and no food yet', () => {
    const time = { tick: 4, wallMs: 1_800_000_000_000, bioScaleOverride: null };
    const game = { time, world: { nest: null, colony: null } };
    expect(V3_TO_V4.migrate(game)).toEqual({
      time: { ...time, worldMs: 1_800_000_000_000, worldScaleOverride: null },
      world: { nest: null, colony: null, food: null },
    });
    // The old data is not changed in place.
    expect(time).toEqual({ tick: 4, wallMs: 1_800_000_000_000, bioScaleOverride: null });
  });

  it('leaves data it cannot read to the schema check', () => {
    expect(V3_TO_V4.migrate(7)).toBe(7);
    const noTime = { world: {} };
    expect(V3_TO_V4.migrate(noTime)).toBe(noTime);
    const noWorld = { time: {}, world: 'x' };
    expect(V3_TO_V4.migrate(noWorld)).toBe(noWorld);
  });
});
