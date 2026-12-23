import { ANT_BUILDS } from './antBuilds';
import { buildAntMesh } from './antMesh';
import { type AntRest, TIP_BONES, type Point as Vec3 } from './antRest';
import { ANT_BONES, type AntBone } from './antRig';
import type { CrowdMeshData } from './crowdMesh';

/**
 * The stand-in for a creature whose model has not come: the ant itself on a made-up rest pose
 * of the contract skeleton. Units: millimetres; +Y up, forward +Z, origin on the ground under
 * the thorax (docs/ASSETS.md).
 */

/** Joints of the body bones; leg joints follow from `LEG_LAYOUT`. */
const BODY_JOINTS: Readonly<Record<string, Vec3>> = {
  root: [0, 0, 0],
  mesosoma: [0, 0.62, 0.15],
  head: [0, 0.75, 0.85],
  'antenna_scape.L': [0.2, 0.95, 1.55],
  'antenna_scape.R': [-0.2, 0.95, 1.55],
  'antenna_funiculus.L': [0.45, 1.25, 1.85],
  'antenna_funiculus.R': [-0.45, 1.25, 1.85],
  'mandible.L': [0.15, 0.55, 1.62],
  'mandible.R': [-0.15, 0.55, 1.62],
  socket_mouth: [0, 0.5, 1.9],
  gaster: [0, 0.62, -0.55],
};

/** Per leg pair: where the coxa sits along the body, and how far forward the foot reaches (mm). */
const LEG_LAYOUT: Readonly<Record<string, { readonly z: number; readonly reach: number }>> = {
  front: { z: 0.55, reach: 0.45 },
  mid: { z: 0.15, reach: 0 },
  hind: { z: -0.25, reach: -0.5 },
};

/** Bind-pose joint (pivot) position of every bone. */
export const PLACEHOLDER_JOINTS = Object.fromEntries(
  ANT_BONES.map((name) => [name, jointOf(name)]),
) as Readonly<Record<AntBone, Vec3>>;

function jointOf(name: AntBone): Vec3 {
  const body = BODY_JOINTS[name];
  if (body) return body;
  const [, pair = '', segment, side] = /^leg_(\w+)_(coxa|femur|tibia)\.([LR])$/.exec(name) ?? [];
  const layout = LEG_LAYOUT[pair];
  if (!layout) throw new Error(`No placeholder joint for bone ${name}`);
  const x = side === 'L' ? 1 : -1;
  const { z, reach } = layout;
  if (segment === 'coxa') return [0.18 * x, 0.4, z];
  if (segment === 'femur') return [0.38 * x, 0.38, z + reach * 0.15];
  return [0.95 * x, 0.8, z + reach * 0.6];
}

/** The end of an antenna, or the foot of a leg: where its tibia ends. */
function tipOf(tibia: AntBone): Vec3 {
  if (tibia === 'antenna_funiculus.L') return [0.55, 1.05, 2.45];
  if (tibia === 'antenna_funiculus.R') return [-0.55, 1.05, 2.45];
  const [x, , z] = PLACEHOLDER_JOINTS[tibia];
  const coxa = PLACEHOLDER_JOINTS[tibia.replace('tibia', 'coxa') as AntBone];
  return [Math.sign(x) * 1.45, 0, coxa[2] + (z - coxa[2]) * 1.6];
}

const REST: AntRest = {
  joints: PLACEHOLDER_JOINTS,
  tips: Object.fromEntries(TIP_BONES.map((name) => [name, tipOf(name)])) as AntRest['tips'],
};
/** The middle level of detail. */
const LEVEL = 2;

export function buildPlaceholderAnt(): CrowdMeshData {
  return buildAntMesh(REST, ANT_BUILDS.ant_worker, LEVEL);
}
