import { CrumbView } from '@view3d/garden/CrumbView';
import { ScanMaps } from '@view3d/gfx/realistic/ScanMaps';
import { type InstancedMesh, Matrix4, Texture, Vector3 } from '@view3d/gfx/three';
import { describe, expect, it } from 'vitest';

const maps = () =>
  new ScanMaps({ color: new Texture(), normal: new Texture(), arm: new Texture() });

function setup() {
  let height = 0;
  const view = new CrumbView(300, maps(), maps(), {
    entrance: { x: 10, z: 20, holeRadiusMm: 3 },
    reachMm: 100,
    heightAt: () => height,
    bare: (x) => x > 0,
  });
  const meshes = view.object.children as InstancedMesh[];
  const places = (): Vector3[] =>
    meshes.flatMap((mesh) =>
      Array.from({ length: mesh.count }, (_, k) => {
        const matrix = new Matrix4();
        mesh.getMatrixAt(k, matrix);
        return new Vector3().setFromMatrixPosition(matrix);
      }),
    );
  const count = () => meshes.reduce((sum, mesh) => sum + mesh.count, 0);
  return { view, places, count, raise: (mm: number) => (height = mm) };
}

describe('CrumbView', () => {
  it('comes gradually as the camera nears, and is not drawn from afar', () => {
    const { view, count } = setup();
    view.update({ x: 10, y: 900, z: 20 });
    expect(view.object.visible).toBe(false);
    view.update({ x: 10, y: 320, z: 20 });
    const some = count();
    view.update({ x: 10, y: 100, z: 20 });
    expect(view.object.visible).toBe(true);
    expect(some).toBeGreaterThan(0);
    expect(count()).toBeGreaterThan(some);
  });

  it('lies on bare ground outside the hole, and rises with the mound', () => {
    const { view, places, raise } = setup();
    view.update({ x: 10, y: 100, z: 20 });
    for (const { x, z } of places()) {
      expect(x).toBeGreaterThan(0);
      expect(Math.hypot(x - 10, z - 20)).toBeGreaterThan(3);
    }
    raise(5);
    view.settle();
    for (const { y } of places()) expect(y).toBeGreaterThan(5);
  });
});
