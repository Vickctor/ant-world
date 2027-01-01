import { CASTES, type Caste } from '../colony/Ant';

/** Floats per ant in `antPose`: position (mm, region space) and orientation quaternion. */
export const SNAPSHOT_POSE_FLOATS = 7;
/**
 * Bytes per ant in `antVisual`: region, caste, animation clip, and the bite it carries in its
 * mandibles (`carryCode` of the food's kind, 0 for none; liquid food shows in `antCrop`).
 */
export const SNAPSHOT_VISUAL_BYTES = 4;

/**
 * Animation clips the model asks for, by their place in ANT_CLIPS; the view maps them to its
 * bone table (docs/ASSETS.md "Klipek"). Walking with a load (M1-07), handing food over in the
 * nest, and tending aphids; dozing in the nest (M1-12); the queen
 * laying (M2-01); a dead ant's body (M2-03); a caterpillar rolled up (MS-08); eating at the food
 * outside, solid or liquid (M8-19); an ant holding on to an insect, and the insect she holds (M8-26).
 */
export const ANT_CLIPS = [
  'idle',
  'walk',
  'carry_walk',
  'feed',
  'tend',
  'rest',
  'lay',
  'dead',
  'curl',
  'bite',
  'drink',
  'fight',
  'struggle',
] as const;
export type AntClip = (typeof ANT_CLIPS)[number];
export const ANT_CLIP_IDLE = 0;
export const ANT_CLIP_WALK = 1;
export const ANT_CLIP_CARRY_WALK = 2;
export const ANT_CLIP_FEED = 3;
export const ANT_CLIP_TEND = 4;
export const ANT_CLIP_REST = 5;
/** The queen lays (M2-01); a model without the clip stands idle. */
export const ANT_CLIP_LAY = 6;
/** A body lying still (M2-03); a model without the clip shows it dozing. */
export const ANT_CLIP_DEAD = 7;
/** A startled caterpillar (MS-08); a model without the clip rests. */
export const ANT_CLIP_CURL = 8;
/** Cutting a piece off something solid, and drinking (M8-19). */
export const ANT_CLIP_BITE = 9;
export const ANT_CLIP_DRINK = 10;
/** An ant tugging at a living insect, and the insect trying to get free (M8-26). */
export const ANT_CLIP_FIGHT = 11;
export const ANT_CLIP_STRUGGLE = 12;

/** The caste byte of a soldier (M8-01b), a worker drawn larger: after the castes. */
export const ANT_CASTE_SOLDIER = CASTES.length;

/** The caste byte of `antVisual`: the caste's place in CASTES; a soldier's is its own. */
export function snapshotCaste(caste: Caste): number {
  return CASTES.indexOf(caste);
}

/** The queen's caste byte: the view draws her larger (her own model comes with M2-01). */
export const ANT_CASTE_QUEEN = snapshotCaste('queen');

/**
 * What the 3D view needs of the ants, as flat preallocated arrays (docs/ARCHITECTURE.md
 * "Pillanatkép"). The simulation writes one after each NPC tick; the view interpolates
 * between the last two. Slots are stable: slot i is the same ant until its generation
 * changes. The colony's dead lie in the slots after its ants (M2-03), with the `dead` clip.
 */
export interface RenderSnapshot {
  tick: number;
  /** Simulated time the poses stand for. */
  simMs: number;
  antCount: number;
  readonly antId: Uint32Array;
  /** When a slot's generation changes, it holds another ant: no interpolation. */
  readonly antGen: Uint16Array;
  readonly antPose: Float32Array;
  readonly antVisual: Uint8Array;
  /** Crop fill, 0–255. */
  readonly antCrop: Uint8Array;
}

export function createRenderSnapshot(capacity: number): RenderSnapshot {
  return {
    tick: 0,
    simMs: 0,
    antCount: 0,
    antId: new Uint32Array(capacity),
    antGen: new Uint16Array(capacity),
    antPose: new Float32Array(capacity * SNAPSHOT_POSE_FLOATS),
    antVisual: new Uint8Array(capacity * SNAPSHOT_VISUAL_BYTES),
    antCrop: new Uint8Array(capacity),
  };
}

/**
 * Where the simulation publishes snapshots (implemented by the application's buffer): it
 * fills the snapshot `beginWrite` returns, then calls `endWrite`.
 */
export interface RenderSnapshotSink {
  beginWrite(): RenderSnapshot;
  endWrite(): void;
}
