import { addClearingThings } from '@app/scene/forest/undergrowth/clearingThings';
import { rod } from '@app/scene/forest/undergrowth/meshMath';
import { PlantMesh } from '@app/scene/forest/undergrowth/PlantMesh';
import { FOREST } from '@content/blueprints/forest';
import { GardenGround } from '@domain/world/GardenGround';
import { describe, expect, it } from 'vitest';

describe('the clearing’s small things (M9-01d)', () => {
  const ground = new GardenGround(FOREST);
  const draw = () => {
    const mesh = new PlantMesh();
    const entranceMm = [FOREST.entrance.x, FOREST.entrance.z] as const;
    const heightAt = (x: number, z: number) => ground.terrain.heightAt(x, z);
    addClearingThings(mesh, { halfMm: ground.halfMm, entranceMm, heightAt }, ground);
    return mesh.build();
  };

  it('are the same in every game, and keep off the mound', () => {
    const made = draw();
    const at = made?.getAttribute('position');
    expect(at?.count).toBeGreaterThan(1000);
    expect(Array.from(at?.array ?? [])).toEqual(
      Array.from(draw()?.getAttribute('position').array ?? []),
    );
    const { x, z, moundRadiusMm } = FOREST.entrance;
    let nearest = Number.POSITIVE_INFINITY;
    for (let k = 0; k < (at?.count ?? 0); k++) {
      nearest = Math.min(nearest, Math.hypot((at?.getX(k) ?? 0) - x, (at?.getZ(k) ?? 0) - z));
    }
    expect(nearest).toBeGreaterThan(moundRadiusMm);
    expect((made?.getIndex()?.count ?? 0) / 3).toBeLessThan(180_000);
  });

  it('makes a rod whose rings stand square to its way', () => {
    const { points, triangles } = rod(
      [
        [0, 0, 0],
        [10, 0, 0],
      ],
      [2, 1],
      4,
    );
    expect(points[2]).toBeCloseTo(2, 5);
    expect(triangles).toHaveLength(4 * 2 * 3);
  });
});
