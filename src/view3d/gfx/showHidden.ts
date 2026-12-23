import type { Mesh, Object3D } from 'three/webgpu';

/**
 * Shows everything hidden under `root`, wherever the camera looks, so a drawing prepares its
 * materials too: rain, crumbs or the ants' nearest level would otherwise stop the game for a
 * moment when they are first seen. A mesh still without a shape is left out: there is nothing
 * to draw yet. Returns how to put everything back.
 */
export function showHidden(root: Object3D): () => void {
  const changed: [object: Object3D, visible: boolean, culled: boolean][] = [];
  root.traverse((object) => {
    const drawn = !isEmpty(object);
    if (object.visible === drawn && !object.frustumCulled) return;
    changed.push([object, object.visible, object.frustumCulled]);
    object.visible = drawn;
    object.frustumCulled = false;
  });
  return () => {
    for (const [object, visible, culled] of changed) {
      object.visible = visible;
      object.frustumCulled = culled;
    }
  };
}

function isEmpty(object: Object3D): boolean {
  const { geometry } = object as Partial<Mesh>;
  return geometry !== undefined && !geometry.hasAttribute('position');
}
