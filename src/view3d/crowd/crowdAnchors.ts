import type { GestureRig } from '../gfx/materials/headGesture';
import { type AntBone, boneIndex } from './antRig';
import type { CrowdMeshData } from './crowdMesh';

export type Vec3 = readonly [number, number, number];

/**
 * Points of the ant's rest pose the crowd hangs things on (M1-06), measured from the mesh
 * itself, so the placeholder and the Blender model both fit: where the gaster meets the
 * waist (it swells from there), and just in front of the closed mandibles (a carried bite).
 * Forward is +Z, up is +Y (docs/ASSETS.md "Szerződés").
 */
export function gasterPivot(mesh: CrowdMeshData): Vec3 {
  const box = boundsOf(mesh, ['gaster']) ?? wholeBounds(mesh);
  return [0, (box.min[1] + box.max[1]) / 2, box.max[2]];
}

/**
 * The centre of a bite of radius `radiusMm` held in the mandibles. A coarse level may have
 * dropped the mandibles: then in front of the head.
 */
export function mouthPoint(mesh: CrowdMeshData, radiusMm: number): Vec3 {
  const mandibles = boundsOf(mesh, ['mandible.L', 'mandible.R']);
  if (mandibles) {
    const { min, max } = mandibles;
    return [(min[0] + max[0]) / 2, min[1], max[2] + radiusMm * 0.4];
  }
  const { min, max } = boundsOf(mesh, ['head']) ?? wholeBounds(mesh);
  return [(min[0] + max[0]) / 2, min[1] + (max[1] - min[1]) * 0.25, max[2] + radiusMm * 0.6];
}

/** Where the antennae and the jaws turn, for `HeadGesture`; null: this mesh has none. */
export function gestureRig(mesh: CrowdMeshData): GestureRig | null {
  const antenna = boundsOf(mesh, ['antenna_scape.L']);
  const jaw = boundsOf(mesh, ['mandible.L']);
  if (!antenna || !jaw) return null;
  // Both grow forward and outward from the head: the joint is at their inner hind end.
  const inner = ({ min, max }: Box): number => (min[0] + max[0] > 0 ? min[0] : max[0]);
  return {
    first: boneIndex('antenna_scape.L'),
    antenna: [inner(antenna), antenna.min[1], antenna.min[2]],
    jaw: [(jaw.min[0] + jaw.max[0]) / 2, (jaw.min[1] + jaw.max[1]) / 2, jaw.min[2]],
  };
}

interface Box {
  readonly min: [number, number, number];
  readonly max: [number, number, number];
}

/** The box of the vertices of `bones`; null when the mesh has none of them. */
function boundsOf(mesh: CrowdMeshData, bones: readonly AntBone[]): Box | null {
  const wanted = bones.map(boneIndex);
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  const count = mesh.bonePart.length / 2;
  for (let v = 0; v < count; v++) {
    if (!wanted.includes(Math.round(mesh.bonePart[v * 2] ?? -1))) continue;
    for (let k = 0; k < 3; k++) {
      const value = mesh.positions[v * 3 + k] ?? 0;
      min[k] = Math.min(min[k] ?? value, value);
      max[k] = Math.max(max[k] ?? value, value);
    }
  }
  return min[0] === Infinity ? null : { min, max };
}

function wholeBounds(mesh: CrowdMeshData): Box {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.positions.length; i++) {
    const k = i % 3;
    const value = mesh.positions[i] ?? 0;
    min[k] = Math.min(min[k] ?? value, value);
    max[k] = Math.max(max[k] ?? value, value);
  }
  return { min, max };
}
