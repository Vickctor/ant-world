import type { Document, Node as GltfNode, Mesh, Root } from '@gltf-transform/core';
import { CREATURE_SKELETONS } from '../../src/view3d/crowd/antRig.ts';
import { CONTRACT } from './contract.ts';
import { checkClips } from './creatureClips.ts';
import { checkFeet } from './creatureFeet.ts';
import { checkSkinning } from './creatureSkinning.ts';
import {
  checkLodOrder,
  checkNodeTransform,
  checkNoImages,
  checkPrimitive,
  checkTriangleCounts,
  lodNames,
  meshTriangles,
} from './gltfChecks.ts';
import type { SourceCreatureItem } from './sourceManifest.ts';

/**
 * A rigged model's contract: the LOD nodes are skinned meshes on the contract skeleton, each
 * vertex follows one bone, sockets have no vertices, the required clips loop at 30 fps, and
 * played through the baked bone table at least three feet stay down and planted feet do not
 * slide (the same table the game draws with).
 */
export function validateCreatureDocument(
  document: Document,
  itemId: string,
  item: SourceCreatureItem,
): string[] {
  const root = document.getRoot();
  const joints =
    root
      .listSkins()[0]
      ?.listJoints()
      .map((joint) => joint.getName()) ?? [];
  const problems = [
    ...checkNoImages(root, itemId),
    ...checkSkeleton(root, itemId, item, joints),
    ...checkLods(root, itemId, item, joints),
    ...checkClips(root, itemId, item),
  ];
  // Baking the bone table throws on a missing skin, joint or clip: the feet only come last.
  if (problems.length === 0) {
    problems.push(...checkFeet(document, itemId, item));
  }
  return problems;
}

/** The manifest's bones are the game's, and the file's one skin has exactly those joints. */
function checkSkeleton(
  root: Root,
  itemId: string,
  item: SourceCreatureItem,
  joints: readonly string[],
): string[] {
  const problems: string[] = [];
  if (!CREATURE_SKELETONS.some((bones) => bones.join() === item.bones.join())) {
    problems.push(`${itemId}: a csontlista eltér a szerződéstől (src/view3d/crowd/antRig.ts)`);
  }
  const skins = root.listSkins().length;
  if (skins !== 1) {
    problems.push(`${itemId}: pontosan egy csontváz (skin) kell, ${skins} van`);
  }
  const missingJoints = item.bones.filter((bone) => !joints.includes(bone));
  const extraJoints = joints.filter((joint) => !item.bones.includes(joint));
  if (missingJoints.length > 0 || extraJoints.length > 0) {
    problems.push(
      `${itemId}: a csontok eltérnek (hiányzik: ${missingJoints.join(', ') || '–'}; fölös: ${extraJoints.join(', ') || '–'})`,
    );
  }
  return problems;
}

/** Each level, then the triangle counts: against the manifest's, and falling level by level. */
function checkLods(
  root: Root,
  itemId: string,
  item: SourceCreatureItem,
  joints: readonly string[],
): string[] {
  const problems: string[] = [];
  const nodes = new Map(root.listNodes().map((node) => [node.getName(), node]));
  const counts: number[] = [];
  for (const name of lodNames(itemId)) {
    const node = nodes.get(name);
    const mesh = node?.getMesh();
    if (!node || !mesh) {
      problems.push(`${name}: hiányzik a .glb-ből`);
      continue;
    }
    problems.push(...checkLod(node, mesh, name, joints, item.sockets));
    counts.push(meshTriangles(mesh));
  }
  if (counts.length === CONTRACT.lodCount) {
    problems.push(...checkTriangleCounts(itemId, counts, item.triangles));
  }
  problems.push(...checkLodOrder(itemId, counts));
  return problems;
}

/** One level of a creature: bound to the skeleton, an identity node, sound skinned primitives. */
function checkLod(
  node: GltfNode,
  mesh: Mesh,
  name: string,
  joints: readonly string[],
  sockets: readonly string[],
): string[] {
  const problems: string[] = [];
  if (!node.getSkin()) {
    problems.push(`${name}: nincs csontvázhoz kötve`);
  }
  problems.push(...checkNodeTransform(node, name));
  for (const primitive of mesh.listPrimitives()) {
    problems.push(
      ...checkPrimitive(primitive, name),
      ...checkSkinning(primitive, name, joints, sockets),
    );
  }
  return problems;
}
