import { type AntPart, buildAntParts, LEG_LENGTHS } from '@view3d/sample/antParts';
import { buildCocoon, buildEgg, buildLarva } from '@view3d/sample/broodParts';
import { describe, expect, it } from 'vitest';

const FAR = 0.38;
const triangles = (parts: ReturnType<typeof buildAntParts>): number =>
  [...parts].reduce((sum, [, g]) => sum + (g.index?.count ?? 0) / 3, 0);

describe('buildAntParts', () => {
  const near = buildAntParts();
  const far = buildAntParts(FAR);

  it('makes sound meshes: finite places and unit normals', () => {
    for (const geometry of [...near.values(), buildEgg(), buildLarva(), buildCocoon()]) {
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      for (let i = 0; i < position.count; i++) {
        const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
        const place = position.getX(i) + position.getY(i) + position.getZ(i);
        if (!Number.isFinite(place) || Math.abs(length - 1) > 1e-3) {
          expect.fail(`vertex ${i} is broken: ${place}, normal ${length}`);
        }
      }
    }
  });

  it('gives every limb segment its length', () => {
    for (const [pair, sizes] of Object.entries(LEG_LENGTHS)) {
      for (const [segment, length] of Object.entries(sizes)) {
        const geometry = near.get(`${pair}_${segment}` as AntPart);
        geometry?.computeBoundingBox();
        expect(geometry?.boundingBox?.max.z).toBeGreaterThan(length * 0.97);
        expect(geometry?.boundingBox?.max.z).toBeLessThan(length * 1.1);
      }
    }
  });

  it('draws ants far away with a fraction of the triangles, from the same parts', () => {
    expect([...far.keys()]).toEqual([...near.keys()]);
    expect(triangles(far)).toBeLessThan(triangles(near) * 0.25);
  });
});
