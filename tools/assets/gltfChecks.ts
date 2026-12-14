import type { Node as GltfNode, Mesh, Primitive, Root } from '@gltf-transform/core';
import { CONTRACT } from './contract.ts';

const PRIMITIVE_TRIANGLES = 4;
const REQUIRED_ATTRIBUTES = ['POSITION', 'NORMAL', 'TEXCOORD_0'] as const;

/** The node names of an item's levels of detail, LOD0 first (`pebble_LOD0`…). */
export function lodNames(itemId: string): string[] {
  return Array.from({ length: CONTRACT.lodCount }, (_, level) => `${itemId}_LOD${level}`);
}

/** The game supplies the palette, so a model file carries no image of its own. */
export function checkNoImages(root: Root, id: string): string[] {
  return root.listTextures().length > 0
    ? [`${id}: a .glb nem tartalmazhat képet (a palettát a játék adja)`]
    : [];
}

/** A LOD node's own transform must be the identity: 1 unit = 1 mm in the mesh itself. */
export function checkNodeTransform(node: GltfNode, name: string): string[] {
  return isIdentity(node.getTranslation(), node.getRotation(), node.getScale())
    ? []
    : [`${name}: a csomópont transzformációja nem egységnyi`];
}

export function checkPrimitive(primitive: Primitive, name: string): string[] {
  const problems: string[] = [];
  if (primitive.getMode() !== PRIMITIVE_TRIANGLES) {
    problems.push(`${name}: csak háromszöglista lehet`);
  }
  const material = primitive.getMaterial()?.getName();
  if (material !== CONTRACT.material) {
    problems.push(`${name}: anyaga '${material}', '${CONTRACT.material}' kell`);
  }
  for (const semantic of REQUIRED_ATTRIBUTES) {
    if (!primitive.getAttribute(semantic)) {
      problems.push(`${name}: hiányzik a ${semantic} attribútum`);
    }
  }
  return problems;
}

/** The triangles of all of a mesh's primitives. */
export function meshTriangles(mesh: Mesh): number {
  let triangles = 0;
  for (const primitive of mesh.listPrimitives()) {
    triangles += triangleCount(primitive);
  }
  return triangles;
}

/** The triangle counts of an item's levels against the manifest's. */
export function checkTriangleCounts(
  itemId: string,
  counts: readonly number[],
  expected: readonly number[],
): string[] {
  return counts.join() === expected.join()
    ? []
    : [`${itemId}: háromszögszám ${counts.join('/')}, a manifest szerint ${expected.join('/')}`];
}

/** Each level must be lighter than the one before it. */
export function checkLodOrder(itemId: string, counts: readonly number[]): string[] {
  const problems: string[] = [];
  for (let level = 1; level < counts.length; level++) {
    if ((counts[level] ?? 0) >= (counts[level - 1] ?? 0)) {
      problems.push(`${itemId}: a LOD${level} nem egyszerűbb, mint a LOD${level - 1}`);
    }
  }
  return problems;
}

function triangleCount(primitive: Primitive): number {
  const indices = primitive.getIndices();
  const count = indices
    ? indices.getCount()
    : (primitive.getAttribute('POSITION')?.getCount() ?? 0);
  return count / 3;
}

function isIdentity(
  translation: readonly number[],
  rotation: readonly number[],
  scale: readonly number[],
): boolean {
  const near = (a: number | undefined, b: number): boolean =>
    Math.abs((a ?? Number.NaN) - b) <= CONTRACT.identityTolerance;
  return (
    translation.every((t) => near(t, 0)) &&
    near(rotation[0], 0) &&
    near(rotation[1], 0) &&
    near(rotation[2], 0) &&
    near(rotation[3], 1) &&
    scale.every((s) => near(s, 1))
  );
}
