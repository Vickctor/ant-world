import type { Document, Node as GltfNode, Mesh } from '@gltf-transform/core';
import { CONTRACT } from './contract.ts';
import {
  checkLodOrder,
  checkNodeTransform,
  checkNoImages,
  checkPrimitive,
  checkTriangleCounts,
  lodNames,
  meshTriangles,
} from './gltfChecks.ts';
import type { SourcePropItem } from './sourceManifest.ts';

/**
 * The contract of a file of props (models without a skeleton): no image and no animation, each
 * prop's LOD nodes on the ground and of a real-world size, the triangle counts of the manifest,
 * and no node besides them.
 */
export function validatePropDocument(
  document: Document,
  assetId: string,
  props: readonly (readonly [string, SourcePropItem])[],
): string[] {
  const root = document.getRoot();
  const nodes = new Map(root.listNodes().map((node) => [node.getName(), node]));
  const expected = new Set(props.flatMap(([itemId]) => lodNames(itemId)));

  const problems = checkNoImages(root, assetId);
  if (root.listAnimations().length > 0) {
    problems.push(`${assetId}: a kellékeknek nincs animációjuk`);
  }
  for (const [itemId, item] of props) {
    problems.push(...checkProp(nodes, itemId, item));
  }
  for (const name of nodes.keys()) {
    if (!expected.has(name)) {
      problems.push(`${assetId}: váratlan csomópont a .glb-ben: ${name}`);
    }
  }
  return problems;
}

/** One prop: each of its levels, then the triangle counts once every level is there. */
function checkProp(
  nodes: ReadonlyMap<string, GltfNode>,
  itemId: string,
  item: SourcePropItem,
): string[] {
  const problems: string[] = [];
  const counts: number[] = [];
  for (const name of lodNames(itemId)) {
    const node = nodes.get(name);
    const mesh = node?.getMesh();
    if (!node || !mesh) {
      problems.push(`${name}: hiányzik a .glb-ből`);
      continue;
    }
    problems.push(...checkPropLod(node, mesh, name));
    counts.push(meshTriangles(mesh));
  }
  if (counts.length === CONTRACT.lodCount) {
    problems.push(
      ...checkTriangleCounts(itemId, counts, item.triangles),
      ...checkLodOrder(itemId, counts),
    );
  }
  return problems;
}

/** One level of a prop: an identity node, sound primitives, the origin on the ground, the size. */
function checkPropLod(node: GltfNode, mesh: Mesh, name: string): string[] {
  const problems = checkNodeTransform(node, name);
  for (const primitive of mesh.listPrimitives()) {
    problems.push(...checkPrimitive(primitive, name));
  }
  const { min, max } = meshBounds(mesh);
  const minY = min[1] ?? 0;
  if (Math.abs(minY) > CONTRACT.groundToleranceMm) {
    problems.push(`${name}: az origó nem a talajon van (legalsó y = ${minY.toFixed(3)})`);
  }
  const size = Math.max(...max.map((hi, axis) => hi - (min[axis] ?? 0)));
  const [low, high] = CONTRACT.sizeRangeMm;
  if (!(size >= low && size <= high)) {
    problems.push(
      `${name}: ${size.toFixed(2)} mm széles; 1 egység = 1 mm, ${low}–${high} mm várható`,
    );
  }
  return problems;
}

/** The box around the positions of all of a mesh's primitives; infinite when it has none. */
function meshBounds(mesh: Mesh): { readonly min: number[]; readonly max: number[] } {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const primitive of mesh.listPrimitives()) {
    const position = primitive.getAttribute('POSITION');
    if (position) {
      const lo = position.getMin([]);
      const hi = position.getMax([]);
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis] ?? 0, lo[axis] ?? 0);
        max[axis] = Math.max(max[axis] ?? 0, hi[axis] ?? 0);
      }
    }
  }
  return { min, max };
}
