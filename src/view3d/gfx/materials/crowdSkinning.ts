import { dot, int, ivec2, mix, normalize, select, textureLoad } from 'three/tsl';
import type { DataTexture, Node } from 'three/webgpu';

/** The skinned vertex of one crowd instance, in the crowd's space. */
export interface CrowdVertex {
  readonly position: Node<'vec3'>;
  readonly normal: Node<'vec3'>;
}

/**
 * GPU skinning shared by the crowd's materials (docs/ASSETS.md "A hangyatömeg rajzolása"):
 * `local` (rest pose, mm) moves rigidly with bone `bone`, blended between frames A and B of
 * the bone table, then the instance's turn, scale and place apply.
 */
export function skinCrowdVertex(
  boneTable: DataTexture,
  bone: Node<'int'>,
  local: Node<'vec3'>,
  localNormal: Node<'vec3'>,
  anim: Node<'vec4'>,
  posScale: Node<'vec4'>,
  orientation: Node<'vec4'>,
): CrowdVertex {
  const row = bone.mul(2);
  const rotationA = textureLoad(boneTable, ivec2(int(anim.x), row));
  const translationA = textureLoad(boneTable, ivec2(int(anim.x), row.add(1))).xyz;
  const rotationB = textureLoad(boneTable, ivec2(int(anim.y), row));
  const translationB = textureLoad(boneTable, ivec2(int(anim.y), row.add(1))).xyz;
  // Normalised lerp on the shorter arc: cheap and smooth enough for a 0.15 s crossfade.
  const alignedB = select(dot(rotationA, rotationB).lessThan(0), rotationB.negate(), rotationB);
  const rotation = normalize(mix(rotationA, alignedB, anim.z)).toVar('boneRotation');
  const translation = mix(translationA, translationB, anim.z);
  const skinned = rotateByQuat(rotation, local).add(translation);
  return {
    position: rotateByQuat(orientation, skinned.mul(posScale.w)).add(posScale.xyz),
    normal: rotateByQuat(orientation, rotateByQuat(rotation, localNormal)),
  };
}

/** v + w·t + q.xyz × t, with t = 2·(q.xyz × v): rotation by a unit quaternion. */
function rotateByQuat(q: Node<'vec4'>, v: Node<'vec3'>): Node<'vec3'> {
  const t = q.xyz.cross(v).mul(2);
  return v.add(t.mul(q.w)).add(q.xyz.cross(t));
}
