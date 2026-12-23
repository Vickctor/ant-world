import { leafMarks } from '@app/scene/forest/models/leafMarks';
import { cellUv, type SurfaceName } from '@view3d/gfx/realistic/surfaceTable';
import { BufferGeometry, Float32BufferAttribute } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

/** Two triangles sharing an edge per slot, apart from the next slot's. */
function quads(...slots: SurfaceName[]): BufferGeometry {
  const made = new BufferGeometry();
  const uv = slots.flatMap((slot) => Array.from({ length: 4 }, () => cellUv(slot)).flat());
  made.setAttribute('position', new Float32BufferAttribute(new Float32Array(slots.length * 12), 3));
  made.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  made.setIndex(slots.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((v) => v + 4 * k)));
  return made;
}

describe('leafMarks (MR-05)', () => {
  it('gives each leaf one number, and wood none', () => {
    const marks = leafMarks(quads('foliage_oak', 'foliage_oak', 'twig'));
    const [first, second, wood] = [marks.slice(0, 4), marks.slice(4, 8), marks.slice(8)];
    expect(new Set(first).size).toBe(1);
    expect(new Set(second).size).toBe(1);
    expect(first[0]).toBeGreaterThan(0);
    expect(second[0]).not.toBe(first[0]);
    expect([...wood]).toEqual([0, 0, 0, 0]);
  });
});
