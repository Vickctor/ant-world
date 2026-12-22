import { partOfUv } from '../crowd/antColors';
import type { Point } from '../crowd/antRest';
import type { CrowdMeshData } from '../crowd/crowdMesh';
import type { Bone, BufferAttribute, Object3D, SkinnedMesh } from '../gfx/three';
import { Vector3 } from '../gfx/three';

/**
 * The crowd meshes of a rigged model from a loaded .glb scene (docs/ASSETS.md "A hangyatömeg
 * rajzolása"): per level of detail, flat-shaded triangles in the bind pose, each vertex with
 * its bone's row in the bone table and its body part (the palette column).
 *
 * The optimizer quantises positions and folds the dequantisation into the inverse bind
 * matrices (tools/assets/optimize.ts); skinning the rest pose here undoes it, so the result is
 * plain millimetres in the model's frame, the same frame the baked bone table moves.
 */
export function extractCrowdLods(
  scene: Object3D,
  nodeNames: readonly string[],
  bones: readonly string[],
): CrowdMeshData[] {
  scene.updateMatrixWorld(true);
  return nodeNames.map((name) => {
    const node = scene.getObjectByName(name) as SkinnedMesh | undefined;
    if (!node?.isSkinnedMesh) {
      throw new Error(`The model has no skinned mesh named ${name}`);
    }
    return toCrowdMesh(node, bones);
  });
}

/** Where the bones of a loaded rigged model turn (mm, the rest pose), by their names. */
export function jointsOf(scene: Object3D): ReadonlyMap<string, Point> {
  scene.updateMatrixWorld(true);
  const joints = new Map<string, Point>();
  const at = new Vector3();
  scene.traverse((node) => {
    if (!(node as Bone).isBone) return;
    at.setFromMatrixPosition(node.matrixWorld);
    joints.set((node.userData.name as string | undefined) ?? node.name, [at.x, at.y, at.z]);
  });
  return joints;
}

function toCrowdMesh(mesh: SkinnedMesh, bones: readonly string[]): CrowdMeshData {
  const rows = mesh.skeleton.bones.map((bone) => {
    const original = (bone.userData.name as string | undefined) ?? bone.name;
    const row = bones.indexOf(original);
    if (row < 0) {
      throw new Error(`Bone ${original} is not in the skeleton contract`);
    }
    return row;
  });
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position') as BufferAttribute;
  const uv = geometry.getAttribute('uv') as BufferAttribute;
  const joints = geometry.getAttribute('skinIndex') as BufferAttribute;
  const weights = geometry.getAttribute('skinWeight') as BufferAttribute;
  if (!position || !uv || !joints || !weights) {
    throw new Error(`${mesh.name}: needs position, uv and skinning attributes`);
  }
  const index = geometry.getIndex();
  const corners = index ? index.count : position.count;
  const positions = new Float32Array(corners * 3);
  const normals = new Float32Array(corners * 3);
  const bonePart = new Float32Array(corners * 2);
  const point = new Vector3();
  for (let corner = 0; corner < corners; corner++) {
    const vertex = index ? index.getX(corner) : corner;
    point.fromBufferAttribute(position, vertex);
    mesh.applyBoneTransform(vertex, point);
    point.applyMatrix4(mesh.matrixWorld);
    point.toArray(positions, corner * 3);
    let strongest = 0;
    for (let k = 1; k < 4; k++) {
      if (weights.getComponent(vertex, k) > weights.getComponent(vertex, strongest)) strongest = k;
    }
    bonePart[corner * 2] = rows[joints.getComponent(vertex, strongest)] ?? 0;
    bonePart[corner * 2 + 1] = partOfUv(uv.getX(vertex), uv.getY(vertex));
  }
  flatNormals(positions, normals);
  return { positions, normals, bonePart, triangleCount: corners / 3 };
}

/** One normal per triangle (the low-poly look), from its corners' winding. */
function flatNormals(positions: Float32Array, normals: Float32Array): void {
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  for (let o = 0; o < positions.length; o += 9) {
    a.fromArray(positions, o);
    b.fromArray(positions, o + 3);
    c.fromArray(positions, o + 6);
    c.sub(b);
    b.sub(a);
    b.cross(c).normalize();
    for (let k = 0; k < 3; k++) b.toArray(normals, o + k * 3);
  }
}
