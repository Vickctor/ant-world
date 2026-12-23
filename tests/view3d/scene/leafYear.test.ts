import { leavesOn } from '@view3d/scene/leafYear';
import { describe, expect, it } from 'vitest';

const on = (day: number) => leavesOn(day, { turned: 0, fallen: 0 });

describe('leavesOn (MR-05)', () => {
  it('is green and full in summer, bare in winter', () => {
    expect(on(196)).toEqual({ turned: 0, fallen: 0 });
    expect(on(350).fallen).toBe(1);
    expect(on(20).fallen).toBe(1);
  });

  it('turns before it falls, and sprouts green in spring', () => {
    const autumn = on(285);
    expect(autumn.turned).toBeGreaterThan(0.8);
    expect(autumn.fallen).toBeLessThan(0.3);
    const spring = on(95);
    expect(spring.turned).toBe(0);
    expect(spring.fallen).toBeGreaterThan(0);
    expect(spring.fallen).toBeLessThan(1);
    expect(on(130).fallen).toBe(0);
  });
});
