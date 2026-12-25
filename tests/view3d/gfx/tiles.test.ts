import { BufferAttribute, BufferGeometry } from '@view3d/gfx/three';
import { tilesOf } from '@view3d/gfx/tiles';
import { describe, expect, it } from 'vitest';

/** A flat square grid of `cells` × `cells` cells of 10 mm. */
function grid(cells: number): BufferGeometry {
  const side = cells + 1;
  const points: number[] = [];
  const corners: number[] = [];
  for (let z = 0; z < side; z++) for (let x = 0; x < side; x++) points.push(x * 10, 0, z * 10);
  for (let z = 0; z < cells; z++) {
    for (let x = 0; x < cells; x++) {
      const a = z * side + x;
      corners.push(a, a + side, a + 1, a + 1, a + side, a + side + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(corners);
  return geometry;
}

const triangles = (geometry: BufferGeometry): string[] => {
  const all = Array.from(geometry.index?.array ?? []);
  return all.flatMap((_, i) => (i % 3 === 0 ? [all.slice(i, i + 3).join()] : []));
};

describe('tilesOf', () => {
  const whole = grid(20);
  const tiles = tilesOf(whole, 50);

  it('keeps every triangle, each in one tile', () => {
    expect(tiles).toHaveLength(16);
    expect(tiles.flatMap(triangles).sort()).toEqual(triangles(whole).sort());
  });

  it('shares the vertices, so rewriting them moves every tile', () => {
    for (const tile of tiles)
      expect(tile.getAttribute('position')).toBe(whole.getAttribute('position'));
  });

  it('bounds each tile by its own triangles, with room to grow', () => {
    for (const tile of tiles) {
      const sphere = tile.boundingSphere;
      expect(sphere?.radius).toBeCloseTo(Math.hypot(25, 25) + 40, 3);
    }
  });
});
