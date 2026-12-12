import { type BioMs, bioMs, MS_PER_DAY, MS_PER_HOUR, type SimMs, simMs } from '@domain/core/units';
import { describe, expect, expectTypeOf, it } from 'vitest';

describe('units', () => {
  it('are plain numbers at runtime', () => {
    expect(simMs(250) + 250).toBe(500);
    expect(MS_PER_DAY).toBe(24 * MS_PER_HOUR);
  });

  it('cannot be mixed up at compile time', () => {
    expectTypeOf(simMs(1)).toEqualTypeOf<SimMs>();
    expectTypeOf(bioMs(1)).not.toEqualTypeOf<SimMs>();
    expectTypeOf<SimMs>().not.toExtend<BioMs>();
    expectTypeOf<number>().not.toExtend<SimMs>();
  });
});
