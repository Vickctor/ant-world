import {
  ANT_CLIP_WALK,
  SNAPSHOT_POSE_FLOATS,
  SNAPSHOT_VISUAL_BYTES,
} from '@application/SnapshotBuffer';
import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import { CROWD_FLOATS_PER_ANT, CROWD_LOOK_BYTES } from './AntCrowdView';
import type { ClipRange } from './antRig';

const CROSSFADE_S = 0.15;
const SIZE_VARIATION = 0.07;

export interface CrowdAnimation {
  readonly walk: ClipRange;
  readonly idle: ClipRange;
  /** Distance of one walk cycle at scale 1, so feet do not slide. */
  readonly strideMm: number;
  /** Bone table frames per second. */
  readonly fps: number;
}

/**
 * Turns render snapshots into a crowd's instance data (docs/ARCHITECTURE.md "Pillanatkép"):
 * the ants of one region, interpolated between the last two snapshots, with the walk cycle
 * driven by the distance actually covered on screen and a short crossfade between clips;
 * what they carry rides along (the crop's fill, the bite's code).
 * Size and colour variation come from each ant's id, so they never change; a caste can be
 * drawn larger (the queen). Per-ant state lives in arrays sized once; nothing is allocated
 * per frame.
 */
export class SnapshotCrowdWriter {
  readonly #animation: CrowdAnimation;
  readonly #scale: number;
  /** The colour table row of every ant this writer draws (crowd/antColors.ts). */
  readonly #lookRow: number;
  /** Size per caste byte (RenderSnapshot.ts); a caste not listed is drawn at 1. */
  readonly #casteScales: readonly number[];
  readonly #walkPhase: Float32Array;
  readonly #idlePhase: Float32Array;
  readonly #fade: Float32Array;
  readonly #clip: Int8Array;
  readonly #last: Float32Array;
  readonly #lastRegion: Int16Array;
  /** The ant id of each instance written last. */
  readonly #idOf: Uint32Array;
  #written = 0;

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
    this.#last = new Float32Array(capacity * 3);
    this.#lastRegion = new Int16Array(capacity).fill(-1);
    this.#idOf = new Uint32Array(capacity);
  }

  /** Instances written by the last `write`. */
  get written(): number {
    return this.#written;
  }

  /** The ant id of instance `n` of the last `write`. */
  idAt(n: number): number {
    return this.#idOf[n] ?? 0;
  }

  /** The instance ant `id` was written to last, or −1 (not in this region). */
  instanceOf(id: number): number {
    for (let n = 0; n < this.#written; n++) {
      if (this.#idOf[n] === id) return n;
    }
    return -1;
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
    const capacity = Math.min(
      this.#fade.length,
      instances.length / CROWD_FLOATS_PER_ANT,
      current.antCount,
    );
    const { walk, idle, strideMm, fps } = this.#animation;
    let n = 0;
    for (let i = 0; i < capacity; i++) {
      const visual = i * SNAPSHOT_VISUAL_BYTES;
      if (current.antVisual[visual] !== region) {
        this.#lastRegion[i] = -1;
        continue;
      }
      const p = i * SNAPSHOT_POSE_FLOATS;
      const blend =
        i < previous.antCount &&
        previous.antVisual[visual] === region &&
        previous.antGen[i] === current.antGen[i]
          ? alpha
          : 1;
      const o = n * CROWD_FLOATS_PER_ANT;
      const id = current.antId[i] ?? i;
      const caste = this.#casteScales[current.antVisual[visual + 1] ?? 0] ?? 1;
      const scale = this.#scale * caste * (1 + (unitHash(id, 1) * 2 - 1) * SIZE_VARIATION);

      for (let k = 0; k < 3; k++) {
        const a = previous.antPose[p + k] ?? 0;
        const b = current.antPose[p + k] ?? 0;
        instances[o + k] = a + (b - a) * blend;
      }
      instances[o + 3] = scale;
      writeBlendedQuaternion(previous.antPose, current.antPose, p + 3, blend, instances, o + 4);

      // Walk cycle from the distance covered since the last frame.
      const l = i * 3;
      let moved = 0;
      if (this.#lastRegion[i] === region) {
        moved = Math.hypot(
          (instances[o] ?? 0) - (this.#last[l] ?? 0),
          (instances[o + 1] ?? 0) - (this.#last[l + 1] ?? 0),
          (instances[o + 2] ?? 0) - (this.#last[l + 2] ?? 0),
        );
      } else {
        this.#walkPhase[i] = unitHash(id, 2);
        this.#idlePhase[i] = unitHash(id, 3);
      }
      this.#last[l] = instances[o] ?? 0;
      this.#last[l + 1] = instances[o + 1] ?? 0;
      this.#last[l + 2] = instances[o + 2] ?? 0;
      this.#lastRegion[i] = region;

      const walking = current.antVisual[visual + 2] === ANT_CLIP_WALK;
      const clip = walking ? 1 : 0;
      if (this.#clip[i] !== clip) {
        this.#fade[i] = this.#clip[i] === -1 ? 1 : 0;
        this.#clip[i] = clip;
      } else {
        this.#fade[i] = Math.min(1, (this.#fade[i] ?? 1) + dtSeconds / CROSSFADE_S);
      }
      this.#walkPhase[i] = ((this.#walkPhase[i] ?? 0) + moved / (strideMm * scale)) % 1;
      this.#idlePhase[i] = ((this.#idlePhase[i] ?? 0) + dtSeconds / (idle.frames / fps)) % 1;
      const walkFrame = walk.start + Math.floor((this.#walkPhase[i] ?? 0) * walk.frames);
      const idleFrame = idle.start + Math.floor((this.#idlePhase[i] ?? 0) * idle.frames);
      instances[o + 8] = walking ? idleFrame : walkFrame;
      instances[o + 9] = walking ? walkFrame : idleFrame;
      instances[o + 10] = this.#fade[i] ?? 1;
      instances[o + 11] = (current.antCrop[i] ?? 0) / 255;

      const look = n * CROWD_LOOK_BYTES;
      looks[look] = this.#lookRow;
      looks[look + 1] = Math.floor(unitHash(id, 5) * 256);
      // The bite it carries (1 + food kind; 0 none), for the carried-food draw call.
      looks[look + 2] = current.antVisual[visual + 3] ?? 0;
      looks[look + 3] = 0;
      this.#idOf[n] = id;
      n++;
    }
    this.#written = n;
    return n;
  }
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
