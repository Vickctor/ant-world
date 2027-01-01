import { SquadFlags } from '@view3d/garden/SquadFlags';
import { DASHED, drawn, type RingPattern, slotPattern, WHOLE } from '@view3d/garden/signPattern';
import { SQUAD_COLORS } from '@view3d/garden/squadColors';
import type { Mesh } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

/** How many separate arcs the ring falls into. */
function arcsOf(pattern: RingPattern, pieces: number): number {
  const on = Array.from({ length: pieces }, (_, k) => drawn(pattern, k, pieces));
  const starts = on.filter((here, k) => here && !on.at(k - 1)).length;
  return starts || (on[0] ? 1 : 0);
}

describe('signPattern', () => {
  it('breaks a squad’s ring into as many arcs as its slot, on the ground and under the ants', () => {
    for (const pieces of [64, 20]) {
      for (const slot of [1, 2, 3]) expect(arcsOf(slotPattern(slot), pieces)).toBe(slot);
    }
  });

  it('tells a place to avoid from one to gather at', () => {
    expect(Array.from({ length: 64 }, (_, k) => drawn(WHOLE, k, 64))).not.toContain(false);
    expect(arcsOf(DASHED, 64)).toBe(16);
  });

  it('puts as many stripes on a squad’s flag as its slot, and none on a guard post’s', () => {
    const stripes = (flags: SquadFlags) =>
      flags.object.children.map((flag) => {
        const colors = (flag.children[1] as Mesh).geometry.getAttribute('color');
        const pale = Array.from({ length: colors.count / 4 }, (_, k) => {
          const [r, g, b] = [colors.getX(k * 4), colors.getY(k * 4), colors.getZ(k * 4)];
          return Math.min(r, g, b) / Math.max(r, g, b) > 0.6;
        });
        return pale.filter((here, k) => here && !pale[k - 1]).length;
      });
    expect(stripes(new SquadFlags(() => 0, SQUAD_COLORS, true))).toEqual([1, 2, 3]);
    expect(stripes(new SquadFlags(() => 0, SQUAD_COLORS))).toEqual([0, 0, 0]);
  });
});
