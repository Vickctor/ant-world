import { bakeModels, type ModelCopy } from '@app/scene/forest/models/bakeModels';
import type { ModelShapes } from '@app/scene/forest/models/ForestModels';
import { BufferGeometry, Float32BufferAttribute } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

/** One triangle: at the foot, along +x, and up at 800 mm. */
function triangle(v = 0.2): BufferGeometry {
  const geometry = new BufferGeometry();
  const f = (values: number[], size: number) => new Float32BufferAttribute(values, size);
  geometry.setAttribute('position', f([0, 0, 0, 10, 0, 0, 0, 800, 0], 3));
  geometry.setAttribute('normal', f([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  geometry.setAttribute('uv', f([0.1, v, 0.1, v, 0.1, v], 2));
  geometry.setIndex([0, 1, 2]);
  return geometry;
}
const shapes: ModelShapes = { shape: (id) => (id === 'cone_pine' ? null : triangle()) };
const copy = (more: Partial<ModelCopy> = {}): ModelCopy => ({
  ...{ id: 'log_mossy', x: 100, z: 50, yaw: 0, scale: [1, 1, 1], sinkMm: 0 },
  ...more,
});

describe('bakeModels', () => {
  it('turns, sizes and lays every vertex on the ground under it', () => {
    const slope = (x: number) => x / 10;
    const turned = copy({ yaw: Math.PI / 2, scale: [2, 1, 1], sinkMm: 1 });
    const position = bakeModels([copy(), turned], 0, shapes, slope)?.getAttribute('position');
    expect(position?.count).toBe(6);
    // The first one's +x corner: 10 mm along x, 1 mm higher on the slope.
    expect([position?.getX(1), position?.getY(1), position?.getZ(1)]).toEqual([110, 11, 50]);
    // The second one's points along +z, twice as far, and stands 1 mm deep.
    expect(position?.getX(4)).toBeCloseTo(100, 3);
    expect(position?.getZ(4)).toBeCloseTo(70, 3);
    expect(position?.getY(4)).toBeCloseTo(9, 3);
  });

  it('draws a trunk out to its height and keeps its foot', () => {
    const trunk = copy({ id: 'trunk_pine', topMm: 1_800, scale: [0.6, 0.6, 0.6] });
    const position = bakeModels([trunk], 0, shapes, () => 0)?.getAttribute('position');
    expect(position?.getY(0)).toBe(0);
    expect(position?.getY(2)).toBeCloseTo(1_800, 2);
  });

  it('leaves out what has not come, and gives nothing for nothing', () => {
    const cone = copy({ id: 'cone_pine' });
    expect(bakeModels([cone, copy()], 0, shapes, () => 0)?.getIndex()?.count).toBe(3);
    expect(bakeModels([cone], 0, shapes, () => 0)).toBeNull();
  });

  it('leaves the fruit off a bare plant, by its palette row, and keeps the leaves (M7-03b)', () => {
    const painted = (row: number): ModelShapes => ({ shape: () => triangle((row + 0.5) / 16) });
    const triangles = (row: number, bare: boolean) =>
      (bakeModels([copy({ bare })], 0, painted(row), () => 0)?.getIndex()?.count ?? 0) / 3;
    for (const leaf of [2, 5, 6]) expect(triangles(leaf, true)).toBe(1);
    for (const fruit of [0, 1, 7, 11, 12]) {
      expect(triangles(fruit, true)).toBe(0);
      expect(triangles(fruit, false)).toBe(1);
    }
  });
});
