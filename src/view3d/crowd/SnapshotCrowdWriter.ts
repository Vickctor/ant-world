import {
  ANT_CLIP_IDLE,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@application/SnapshotBuffer';
import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import { CROWD_FLOATS_PER_ANT, CROWD_LOOK_BYTES } from './AntCrowdView';
import type { ClipRange } from './antRig';
import { isStepping } from './crowdClips';

const CROSSFADE_S = 0.15;
const SIZE_VARIATION = 0.07;

/** Most levels of detail a writer sorts into (the creature's LODs). */
export const MAX_CROWD_LEVELS = 4;

/** One level's instance arrays (an `AntCrowdView`'s). */
export interface CrowdTarget {
  readonly instances: Float32Array;
  readonly looks: Uint8Array;
}

/** Picks each drawn ant's level of detail, or leaves it out (M1-11; `CrowdLod`). */
export interface CrowdSorter {
  /** The level for snapshot slot `slot` at (x, y, z) in the crowd's space, or −1: not seen. */
  levelOf(slot: number, x: number, y: number, z: number): number;
}

export interface CrowdAnimation {
  /** The bone table's range of every clip, by its code (ANT_CLIPS; `crowdClips`). */
  readonly clips: readonly ClipRange[];
  /** Distance of one walk cycle at scale 1, so feet do not slide. */
  readonly strideMm: number;
  /** Bone table frames per second. */
  readonly fps: number;
}

/**
 * Turns render snapshots into a crowd's instance data (docs/ARCHITECTURE.md "Pillanatkép"):
 * the ants of one region, interpolated between the last two snapshots, in the clip the model
 * asks for, with a short crossfade from the one before. Walking clips advance with the
 * distance actually covered on screen, the others with time. What they carry rides along
 * (the crop's fill, the bite's code).
 * Size and colour variation come from each ant's id, so they never change; a caste can be
 * drawn larger (the queen). Per-ant state lives in arrays sized once; nothing is allocated
 * per frame.
 *
 * With a `CrowdSorter` (M1-11) each ant goes to the arrays of its level of detail, packed from
 * the start, and the ones out of sight to none: only what is seen is drawn. Their animation
 * goes on all the same, so an ant coming into view is where its clip should be.
 */
export class SnapshotCrowdWriter {
  readonly #animation: CrowdAnimation;
  readonly #scale: number;
  /** The colour table row of every ant this writer draws (crowd/antColors.ts). */
  readonly #lookRow: number;
  /** Size per caste byte (RenderSnapshot.ts); a caste not listed is drawn at 1. */
  readonly #casteScales: readonly number[];
  /** Where each ant is in the walking clips (by distance) and in the others (by time), 0…1. */
  /** The ant left out: the player looks out of her eye, or she is drawn apart (M9-02); −1: none. */
  hidden = -1;
  readonly #walkPhase: Float32Array;
  readonly #idlePhase: Float32Array;
  readonly #fade: Float32Array;
  /** The clip each ant shows, and the one it fades from; −1 before its first frame. */
  readonly #clip: Int8Array;
  readonly #from: Int8Array;
  readonly #last: Float32Array;
  /** The place of the ant being written (mm). */
  readonly #at: [number, number, number] = [0, 0, 0];
  readonly #lastRegion: Int16Array;
  /** The ant id of each instance written last, level by level (`capacity` per level). */
  readonly #idOf: Uint32Array;
  readonly #counts = new Int32Array(MAX_CROWD_LEVELS);
  readonly #capacity: number;
  #written = 0;
  /** The arrays of the last single-level `write`, so it allocates nothing either. */
  #single: CrowdTarget[] = [];

  constructor(
    animation: CrowdAnimation,
    scale: number,
    capacity: number,
    lookRow = 0,
    casteScales: readonly number[] = [],
  ) {
    this.#animation = animation;
    this.#lookRow = lookRow;
    this.#casteScales = casteScales;
    this.#scale = scale;
    this.#walkPhase = new Float32Array(capacity);
    this.#idlePhase = new Float32Array(capacity);
    this.#fade = new Float32Array(capacity).fill(1);
    this.#clip = new Int8Array(capacity).fill(-1);
    this.#from = new Int8Array(capacity).fill(-1);
    this.#last = new Float32Array(capacity * 3);
    this.#lastRegion = new Int16Array(capacity).fill(-1);
    this.#capacity = capacity;
    this.#idOf = new Uint32Array(capacity * MAX_CROWD_LEVELS);
  }

  /** Instances written by the last write, on all levels. */
  get written(): number {
    return this.#written;
  }

  /** Instances written to `level` by the last write. */
  writtenAt(level: number): number {
    return this.#counts[level] ?? 0;
  }

  /** The ant id of instance `n` of `level` (the only one of a single-level write). */
  idAt(n: number, level = 0): number {
    return this.#idOf[level * this.#capacity + n] ?? 0;
  }

  /**
   * Where ant `id` was written last: `level × capacity + instance` (the instance itself on a
   * single level), or −1 (not drawn).
   */
  instanceOf(id: number): number {
    for (let level = 0; level < MAX_CROWD_LEVELS; level++) {
      const base = level * this.#capacity;
      const count = this.#counts[level] ?? 0;
      for (let n = 0; n < count; n++) {
        if (this.#idOf[base + n] === id) return base + n;
      }
    }
    return -1;
  }

  get capacity(): number {
    return this.#capacity;
  }

  /**
   * Writes the ants of `region` into `instances` and `looks`, packed from the start;
   * returns how many. `alpha` blends `previous` → `current`.
   */
  write(
    previous: RenderSnapshot,
    current: RenderSnapshot,
    alpha: number,
    region: number,
    dtSeconds: number,
    instances: Float32Array,
    looks: Uint8Array,
  ): number {
    const single = this.#single[0];
    if (!single || single.instances !== instances || single.looks !== looks) {
      this.#single = [{ instances, looks }];
    }
    return this.writeLevels(previous, current, alpha, region, dtSeconds, this.#single, null);
  }

  /**
   * Writes the ants of `region` into the arrays of the level `sorter` picks for each (all to
   * the first without one), packed from the start; returns how many in all.
   */
  writeLevels(
    previous: RenderSnapshot,
    current: RenderSnapshot,
    alpha: number,
    region: number,
    dtSeconds: number,
    targets: readonly CrowdTarget[],
    sorter: CrowdSorter | null,
  ): number {
    const levels = Math.min(targets.length, MAX_CROWD_LEVELS);
    const room = this.#room(targets, levels);
    const capacity = Math.min(this.#capacity, current.antCount);
    this.#counts.fill(0);
    let written = 0;
    for (let i = 0; i < capacity; i++) {
      const scale = this.#scaleOf(current, i, region);
      if (!(scale > 0)) {
        this.#lastRegion[i] = -1;
        continue;
      }
      const blend = isSameAnt(previous, current, i, region) ? alpha : 1;
      this.#blendPlace(previous.antPose, current.antPose, i, blend);
      const id = current.antId[i] ?? i;
      const moved = this.#moved(i, id, region);
      this.#advance(i, this.#askedClip(current, i), moved / scale, dtSeconds);
      // Drawn only where it is seen, at its level of detail.
      const level = sorter ? sorter.levelOf(i, this.#at[0], this.#at[1], this.#at[2]) : 0;
      const target = level >= 0 && level < levels ? targets[level] : undefined;
      const n = this.#counts[level] ?? 0;
      if (!target || n >= room) continue;
      this.#writeInstance(target.instances, n * CROWD_FLOATS_PER_ANT, current, i, scale);
      const quaternion = i * SNAPSHOT_POSE_FLOATS + 3;
      const o = n * CROWD_FLOATS_PER_ANT + 4;
      const to = current.antPose;
      writeBlendedQuaternion(previous.antPose, to, quaternion, blend, target.instances, o);
      this.#writeLook(target.looks, n * CROWD_LOOK_BYTES, current, i, id);
      this.#idOf[level * this.#capacity + n] = id;
      this.#counts[level] = n + 1;
      written++;
    }
    this.#written = written;
    return written;
  }

  /** How many ants fit on every level. */
  #room(targets: readonly CrowdTarget[], levels: number): number {
    let room = this.#capacity;
    for (let level = 0; level < levels; level++) {
      room = Math.min(room, (targets[level]?.instances.length ?? 0) / CROWD_FLOATS_PER_ANT);
    }
    return room;
  }

  /**
   * How large the ant in slot `i` is drawn; 0: not by this crowd. A caste sized 0 is another
   * crowd's (the queen has her own model, M2-01).
   */
  #scaleOf(current: RenderSnapshot, i: number, region: number): number {
    const visual = i * SNAPSHOT_VISUAL_BYTES;
    if (current.antVisual[visual] !== region) return 0;
    const caste = this.#casteScales[current.antVisual[visual + 1] ?? 0] ?? 1;
    const id = current.antId[i] ?? i;
    if (id === this.hidden) return 0;
    return this.#scale * caste * (1 + (unitHash(id, 1) * 2 - 1) * SIZE_VARIATION);
  }

  /** Puts the place of slot `i`, between the two snapshots, into `#at`. */
  #blendPlace(from: Float32Array, to: Float32Array, i: number, t: number): void {
    const p = i * SNAPSHOT_POSE_FLOATS;
    this.#at[0] = lerp(from[p] ?? 0, to[p] ?? 0, t);
    this.#at[1] = lerp(from[p + 1] ?? 0, to[p + 1] ?? 0, t);
    this.#at[2] = lerp(from[p + 2] ?? 0, to[p + 2] ?? 0, t);
  }

  /** How far the ant went since the last frame (mm); one just come starts its clips anew. */
  #moved(i: number, id: number, region: number): number {
    const l = i * 3;
    const last = this.#last;
    const x = this.#at[0];
    const y = this.#at[1];
    const z = this.#at[2];
    let moved = 0;
    if (this.#lastRegion[i] === region) {
      moved = Math.hypot(x - (last[l] ?? 0), y - (last[l + 1] ?? 0), z - (last[l + 2] ?? 0));
    } else {
      this.#walkPhase[i] = unitHash(id, 2);
      this.#idlePhase[i] = unitHash(id, 3);
    }
    last[l] = x;
    last[l + 1] = y;
    last[l + 2] = z;
    this.#lastRegion[i] = region;
    return moved;
  }

  #askedClip(current: RenderSnapshot, i: number): number {
    const asked = current.antVisual[i * SNAPSHOT_VISUAL_BYTES + 2] ?? ANT_CLIP_IDLE;
    return asked < this.#animation.clips.length ? asked : ANT_CLIP_IDLE;
  }

  /** Moves the clips on by the distance walked (at scale 1) and the time, fading to `clip`. */
  #advance(i: number, clip: number, walkedMm: number, dtSeconds: number): void {
    const { clips, strideMm, fps } = this.#animation;
    const shown = this.#clip[i] ?? -1;
    if (shown !== clip) {
      this.#from[i] = shown === -1 ? clip : shown;
      this.#fade[i] = shown === -1 ? 1 : 0;
      this.#clip[i] = clip;
    } else {
      this.#fade[i] = Math.min(1, (this.#fade[i] ?? 1) + dtSeconds / CROSSFADE_S);
    }
    // A clip that stands still runs at its own length; while walking, the one faded from.
    const timed = clips[isStepping(clip) ? (this.#from[i] ?? clip) : clip] ?? clips[ANT_CLIP_IDLE];
    this.#walkPhase[i] = ((this.#walkPhase[i] ?? 0) + walkedMm / strideMm) % 1;
    this.#idlePhase[i] = ((this.#idlePhase[i] ?? 0) + (dtSeconds * fps) / (timed?.frames ?? 1)) % 1;
  }

  /** Everything of instance `o` but its turn. */
  #writeInstance(
    out: Float32Array,
    o: number,
    current: RenderSnapshot,
    i: number,
    scale: number,
  ): void {
    out[o] = this.#at[0];
    out[o + 1] = this.#at[1];
    out[o + 2] = this.#at[2];
    out[o + 3] = scale;
    out[o + 8] = this.#frame(this.#from[i] ?? 0, i);
    out[o + 9] = this.#frame(this.#clip[i] ?? 0, i);
    out[o + 10] = this.#fade[i] ?? 1;
    out[o + 11] = (current.antCrop[i] ?? 0) / 255;
  }

  #writeLook(looks: Uint8Array, at: number, current: RenderSnapshot, i: number, id: number): void {
    looks[at] = this.#lookRow;
    looks[at + 1] = Math.floor(unitHash(id, 5) * 256);
    // The bite it carries (1 + food kind; 0 none), for the carried-food draw call.
    looks[at + 2] = current.antVisual[i * SNAPSHOT_VISUAL_BYTES + 3] ?? 0;
    looks[at + 3] = 0;
  }

  /** The bone table frame of clip `code` for ant slot `i`, at its phase. */
  #frame(code: number, i: number): number {
    const range = this.#animation.clips[code] ?? this.#animation.clips[ANT_CLIP_IDLE];
    if (!range) return 0;
    const phase = (isStepping(code) ? this.#walkPhase[i] : this.#idlePhase[i]) ?? 0;
    return range.start + Math.min(range.frames - 1, Math.floor(phase * range.frames));
  }
}

/** Was slot `i` the same ant, in the same region, in the snapshot before? */
function isSameAnt(
  previous: RenderSnapshot,
  current: RenderSnapshot,
  i: number,
  region: number,
): boolean {
  return (
    i < previous.antCount &&
    previous.antVisual[i * SNAPSHOT_VISUAL_BYTES] === region &&
    previous.antGen[i] === current.antGen[i]
  );
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Normalised lerp of two quaternions on the shorter arc. */
function writeBlendedQuaternion(
  from: Float32Array,
  to: Float32Array,
  at: number,
  t: number,
  out: Float32Array,
  o: number,
): void {
  const ax = from[at] ?? 0;
  const ay = from[at + 1] ?? 0;
  const az = from[at + 2] ?? 0;
  const aw = from[at + 3] ?? 1;
  let bx = to[at] ?? 0;
  let by = to[at + 1] ?? 0;
  let bz = to[at + 2] ?? 0;
  let bw = to[at + 3] ?? 1;
  if (ax * bx + ay * by + az * bz + aw * bw < 0) {
    bx = -bx;
    by = -by;
    bz = -bz;
    bw = -bw;
  }
  const x = ax + (bx - ax) * t;
  const y = ay + (by - ay) * t;
  const z = az + (bz - az) * t;
  const w = aw + (bw - aw) * t;
  const length = Math.hypot(x, y, z, w) || 1;
  out[o] = x / length;
  out[o + 1] = y / length;
  out[o + 2] = z / length;
  out[o + 3] = w / length;
}

/** A stable pseudo-random number in [0, 1) from an ant id and a salt. */
function unitHash(id: number, salt: number): number {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(salt, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4_294_967_296;
}
