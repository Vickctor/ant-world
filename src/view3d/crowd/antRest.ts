import { ANT_BONES, type AntBone, boneIndex } from './antRig';
import type { CrowdMeshData } from './crowdMesh';

export type Point = readonly [number, number, number];

/** Bones whose far end no other bone marks. */
export type TipBone = Extract<
  AntBone,
  `leg_${string}_tibia.${string}` | `antenna_funiculus.${string}`
>;

/** An ant standing still, as the bone table's clips start from: where every bone turns (mm). */
export interface AntRest {
  readonly joints: Readonly<Record<AntBone, Point>>;
  /** The feet, and the antennae's ends. */
  readonly tips: Readonly<Record<TipBone, Point>>;
}

export const TIP_BONES = ANT_BONES.filter(
  (name): name is TipBone => name.includes('_tibia.') || name.startsWith('antenna_funiculus.'),
);

/**
 * The rest pose of a rigged model: its bones' joints, its soles as the manifest gives them (a
 * hair's breadth off, and the steps would slip), and the antennae's ends measured on its `mesh`.
 */
export function antRestOf(
  joints: ReadonlyMap<string, Point>,
  mesh: CrowdMeshData,
  feet: Readonly<Record<string, Point>>,
): AntRest {
  const found = Object.fromEntries(
    ANT_BONES.map((name) => {
      const joint = joints.get(name);
      if (!joint) throw new Error(`The model has no bone ${name}`);
      return [name, joint];
    }),
  ) as Record<AntBone, Point>;
  const tips = Object.fromEntries(
    TIP_BONES.map((name) => [name, feet[name] ?? farthestOf(mesh, boneIndex(name), found[name])]),
  ) as Record<TipBone, Point>;
  return { joints: found, tips };
}

/** The point of `bone`'s mesh farthest from its joint. */
function farthestOf(mesh: CrowdMeshData, bone: number, from: Point): Point {
  let best: Point = from;
  let far = 0;
  for (let v = 0; v < mesh.bonePart.length / 2; v++) {
    if (mesh.bonePart[v * 2] !== bone) continue;
    const at: Point = [
      mesh.positions[v * 3] ?? 0,
      mesh.positions[v * 3 + 1] ?? 0,
      mesh.positions[v * 3 + 2] ?? 0,
    ];
    const distance = Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    if (distance > far) [best, far] = [at, distance];
  }
  return best;
}
