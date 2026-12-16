/**
 * The ant skeleton contract (docs/ASSETS.md): bone names and order, shared by the generated
 * placeholder, the Blender recipe (M0-10) and the baked bone table. Indices are stable.
 */
export const ANT_BONES = [
  'root',
  'mesosoma',
  'head',
  'antenna_scape.L',
  'antenna_scape.R',
  'antenna_funiculus.L',
  'antenna_funiculus.R',
  'mandible.L',
  'mandible.R',
  'socket_mouth',
  'gaster',
  'leg_front_coxa.L',
  'leg_front_femur.L',
  'leg_front_tibia.L',
  'leg_front_coxa.R',
  'leg_front_femur.R',
  'leg_front_tibia.R',
  'leg_mid_coxa.L',
  'leg_mid_femur.L',
  'leg_mid_tibia.L',
  'leg_mid_coxa.R',
  'leg_mid_femur.R',
  'leg_mid_tibia.R',
  'leg_hind_coxa.L',
  'leg_hind_femur.L',
  'leg_hind_tibia.L',
  'leg_hind_coxa.R',
  'leg_hind_femur.R',
  'leg_hind_tibia.R',
] as const;

/** The caterpillar's skeleton (MS-08): no legs of its own, a chain of segments. */
export const CATERPILLAR_BONES = [
  'root',
  'head',
  ...([1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const).map((n) => `segment_${n}`),
];

/** The spider's skeleton (MS-11): two body parts, the palps and eight legs. */
export const SPIDER_BONES = [
  ...['root', 'prosoma', 'abdomen', 'palp.L', 'palp.R'],
  ...['first', 'second', 'third', 'fourth'].flatMap((pair) =>
    ['L', 'R'].flatMap((side) =>
      ['coxa', 'femur', 'tibia'].map((part) => `leg_${pair}_${part}.${side}`),
    ),
  ),
];

/** Every skeleton a creature may have: the ant's fits all six-legged ones. */
export const CREATURE_SKELETONS: readonly (readonly string[])[] = [
  ANT_BONES,
  CATERPILLAR_BONES,
  SPIDER_BONES,
];

export type AntBone = (typeof ANT_BONES)[number];

/** Parent of each bone (index into ANT_BONES); -1 for the root. */
export const ANT_BONE_PARENTS: readonly number[] = ANT_BONES.map((name) => {
  if (name === 'root') return -1;
  if (name === 'mesosoma') return boneIndex('root');
  if (name.startsWith('antenna_funiculus'))
    return boneIndex(`antenna_scape${name.slice(-2)}` as AntBone);
  if (name.startsWith('leg_')) {
    const [, pair, segment, side] = /^leg_(\w+)_(coxa|femur|tibia)(\.[LR])$/.exec(name) ?? [];
    if (segment === 'coxa') return boneIndex('mesosoma');
    const previous = segment === 'femur' ? 'coxa' : 'femur';
    return boneIndex(`leg_${pair}_${previous}${side}` as AntBone);
  }
  if (name === 'gaster' || name === 'head') return boneIndex('mesosoma');
  return boneIndex('head');
});

export function boneIndex(name: AntBone): number {
  return ANT_BONES.indexOf(name);
}

/** Bone slots in the bone table: 29 used, 3 spare (queen's egg socket, later wings). */
export const BONE_TABLE_BONES = 32;
/** Frames in the bone table (x axis), across all clips. */
export const BONE_TABLE_FRAMES = 512;
/** Sampling rate of the bone table. */
export const BONE_TABLE_FPS = 60;
/** Texels per bone and frame: rotation quaternion, then translation. */
export const TEXELS_PER_BONE = 2;

/** One clip inside the bone table. */
export interface ClipRange {
  readonly start: number;
  readonly frames: number;
}

/** The skinning transforms of every bone for every frame, ready for a texture. */
export interface BoneTableData {
  /** RGBA float texels, `BONE_TABLE_FRAMES` wide, `BONE_TABLE_BONES × 2` high. */
  readonly texels: Float32Array;
  readonly clips: Readonly<Record<'walk' | 'idle', ClipRange>>;
  /** Distance covered by one walk cycle, so the gait follows the ground without sliding. */
  readonly strideLengthMm: number;
}
