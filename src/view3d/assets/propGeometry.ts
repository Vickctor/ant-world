import {
  type BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  type InterleavedBufferAttribute,
  type Mesh,
  type Object3D,
  Uint16BufferAttribute,
  Uint32BufferAttribute,
} from '../gfx/three';
import type { PropLod } from './AssetLoader';

const BAKED_ATTRIBUTES = ['position', 'normal', 'uv'] as const;

/**
 * The levels of detail of one prop from a loaded .glb scene, in the prop's own space.
 *
 * The optimizer quantises vertices and moves the dequantisation into the node transform
 * (tools/assets/optimize.ts). Here the attributes become plain floats with that transform
 * applied, so a view can instance the geometry without the node, and every LOD shares one
 * frame: millimetres, y up, origin on the ground.
 */
export function extractPropLods(scene: Object3D, nodeNames: readonly string[]): PropLod[] {
  scene.updateMatrixWorld(true);
  return nodeNames.map((name) => {
    const node = scene.getObjectByName(name);
    if (!node || !(node as Mesh).isMesh) {
      throw new Error(`The model has no mesh named ${name}`);
    }
    const mesh = node as Mesh;
    const geometry = toFloatGeometry(mesh.geometry);
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const index = geometry.getIndex();
    const vertices = index ? index.count : geometry.getAttribute('position').count;
    return { geometry, triangles: vertices / 3 };
  });
}

function toFloatGeometry(source: BufferGeometry): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const name of BAKED_ATTRIBUTES) {
    const attribute = source.getAttribute(name) as BufferAttribute | InterleavedBufferAttribute;
    if (!attribute) {
      throw new Error(`The model lacks the ${name} attribute`);
    }
    const { count, itemSize } = attribute;
    const values = new Float32Array(count * itemSize);
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < itemSize; c++) {
        // getComponent undoes the quantisation of normalised integer attributes.
        values[i * itemSize + c] = attribute.getComponent(i, c);
      }
    }
    geometry.setAttribute(name, new Float32BufferAttribute(values, itemSize));
  }
  const index = source.getIndex();
  if (index) {
    const indices = Array.from(index.array as ArrayLike<number>);
    const wide = indices.some((i) => i > 0xffff);
    geometry.setIndex(
      wide ? new Uint32BufferAttribute(indices, 1) : new Uint16BufferAttribute(indices, 1),
    );
  }
  return geometry;
}
