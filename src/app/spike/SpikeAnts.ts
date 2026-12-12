import type { Rng } from '@domain/core/Rng';
import { CROWD_FLOATS_PER_ANT, CROWD_LOOK_BYTES } from '@view3d/crowd/AntCrowdView';
import type { BoneTableData, ClipRange } from '@view3d/crowd/antRig';

/** The area the spike ants roam: the soil face of the farm (mm). */
export interface RoamArea {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

const WALK_SPEED_MM_S = 7;
const CROSSFADE_S = 0.15;
const SIZE_VARIATION = 0.07;
const WARM_SHARE = 0.1;

/**
 * Stand-in for the colony in the render measurement: ants wander over the soil face, walk
 * and pause, and turn like on tunnel floors, walls and ceilings (their belly always faces a
 * surface in the farm plane). It writes the crowd's instance arrays directly, as the real
 * snapshot reader will (M0-07). Structure of arrays, nothing allocated per frame.
 */
export class SpikeAnts {
  readonly count: number;
  readonly #area: RoamArea;
  readonly #walk: ClipRange;
  readonly #idle: ClipRange;
  readonly #strideMm: number;

  readonly #x: Float32Array;
  readonly #y: Float32Array;
  readonly #z: Float32Array;
  readonly #heading: Float32Array;
  readonly #turnRate: Float32Array;
  readonly #belly: Int8Array;
  readonly #scale: Float32Array;
  readonly #walking: Uint8Array;
  readonly #stateTimer: Float32Array;
  readonly #walkPhase: Float32Array;
  readonly #idlePhase: Float32Array;
  readonly #fade: Float32Array;
  readonly #rng: Rng;

  /** `scale`: the model's size factor; the stride grows with it, so feet do not slide. */
  constructor(
    count: number,
    area: RoamArea,
    model: { table: BoneTableData; scale: number },
    rng: Rng,
  ) {
    const { table, scale } = model;
    this.count = count;
    this.#area = area;
    this.#walk = table.clips.walk;
    this.#idle = table.clips.idle;
    this.#strideMm = table.strideLengthMm * scale;
    this.#rng = rng;
    this.#x = new Float32Array(count);
    this.#y = new Float32Array(count);
    this.#z = new Float32Array(count);
    this.#heading = new Float32Array(count);
    this.#turnRate = new Float32Array(count);
    this.#belly = new Int8Array(count);
    this.#scale = new Float32Array(count);
    this.#walking = new Uint8Array(count);
    this.#stateTimer = new Float32Array(count);
    this.#walkPhase = new Float32Array(count);
    this.#idlePhase = new Float32Array(count);
    this.#fade = new Float32Array(count).fill(1);

    for (let i = 0; i < count; i++) {
      this.#x[i] = area.minX + rng.float() * (area.maxX - area.minX);
      this.#y[i] = area.minY + rng.float() * (area.maxY - area.minY);
      this.#z[i] = area.minZ + rng.float() * (area.maxZ - area.minZ);
      this.#heading[i] = rng.float() * Math.PI * 2;
      this.#belly[i] = rng.chance(0.5) ? 1 : -1;
      this.#scale[i] = scale * (1 + (rng.float() * 2 - 1) * SIZE_VARIATION);
      this.#walking[i] = rng.chance(0.8) ? 1 : 0;
      this.#stateTimer[i] = 1 + rng.float() * 4;
      this.#walkPhase[i] = rng.float();
      this.#idlePhase[i] = rng.float();
    }
  }

  /** Palette, brightness and flags; once, not per frame. */
  writeLooks(looks: Uint8Array): void {
    for (let i = 0; i < this.count; i++) {
      const o = i * CROWD_LOOK_BYTES;
      looks[o] = this.#rng.chance(WARM_SHARE) ? 255 : 0;
      looks[o + 1] = this.#rng.int(256);
      looks[o + 2] = 0;
      looks[o + 3] = 0;
    }
  }

  /** Advances every ant by `dt` seconds and writes its instance data. */
  update(dt: number, instances: Float32Array): void {
    const area = this.#area;
    for (let i = 0; i < this.count; i++) {
      let timer = (this.#stateTimer[i] ?? 0) - dt;
      let walking = this.#walking[i] === 1;
      let fade = Math.min(1, (this.#fade[i] ?? 1) + dt / CROSSFADE_S);
      if (timer <= 0) {
        walking = !walking;
        timer = walking ? 2 + this.#rng.float() * 6 : 0.5 + this.#rng.float() * 2.5;
        fade = 0;
        this.#turnRate[i] = (this.#rng.float() * 2 - 1) * 1.2;
      }
      this.#stateTimer[i] = timer;
      this.#walking[i] = walking ? 1 : 0;
      this.#fade[i] = fade;

      let heading = this.#heading[i] ?? 0;
      let x = this.#x[i] ?? 0;
      let y = this.#y[i] ?? 0;
      if (walking) {
        heading += (this.#turnRate[i] ?? 0) * dt;
        const step = WALK_SPEED_MM_S * dt;
        x += Math.cos(heading) * step;
        y += Math.sin(heading) * step;
        if (x < area.minX || x > area.maxX) {
          heading = Math.PI - heading;
          x = Math.min(area.maxX, Math.max(area.minX, x));
        }
        if (y < area.minY || y > area.maxY) {
          heading = -heading;
          y = Math.min(area.maxY, Math.max(area.minY, y));
        }
        this.#walkPhase[i] = ((this.#walkPhase[i] ?? 0) + step / this.#strideMm) % 1;
      } else {
        this.#idlePhase[i] = ((this.#idlePhase[i] ?? 0) + dt / (this.#idle.frames / 60)) % 1;
      }
      this.#heading[i] = heading;
      this.#x[i] = x;
      this.#y[i] = y;

      this.#write(i, instances, heading, walking, fade);
    }
  }

  #write(i: number, out: Float32Array, heading: number, walking: boolean, fade: number): void {
    const o = i * CROWD_FLOATS_PER_ANT;
    out[o] = this.#x[i] ?? 0;
    out[o + 1] = this.#y[i] ?? 0;
    out[o + 2] = this.#z[i] ?? 0;
    out[o + 3] = this.#scale[i] ?? 1;

    // Basis: forward f in the farm plane, up u ⟂ f in the same plane, left l = u × f = ±z.
    const fx = Math.cos(heading);
    const fy = Math.sin(heading);
    const side = this.#belly[i] ?? 1;
    const ux = -fy * side;
    const uy = fx * side;
    const lz = ux * fy - uy * fx;
    // Rotation matrix columns: X → l = (0, 0, lz), Y → u = (ux, uy, 0), Z → f = (fx, fy, 0).
    writeQuaternionFromBasis(out, o + 4, 0, 0, lz, ux, uy, 0, fx, fy, 0);

    const walkFrame = this.#walk.start + Math.floor((this.#walkPhase[i] ?? 0) * this.#walk.frames);
    const idleFrame = this.#idle.start + Math.floor((this.#idlePhase[i] ?? 0) * this.#idle.frames);
    out[o + 8] = walking ? idleFrame : walkFrame;
    out[o + 9] = walking ? walkFrame : idleFrame;
    out[o + 10] = fade;
    out[o + 11] = 0.5;
  }
}

/** Quaternion of the rotation whose matrix columns are x, y, z (Shepperd's method). */
function writeQuaternionFromBasis(
  out: Float32Array,
  o: number,
  m00: number,
  m10: number,
  m20: number,
  m01: number,
  m11: number,
  m21: number,
  m02: number,
  m12: number,
  m22: number,
): void {
  const trace = m00 + m11 + m22;
  let x: number;
  let y: number;
  let z: number;
  let w: number;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    w = 0.25 / s;
    x = (m21 - m12) * s;
    y = (m02 - m20) * s;
    z = (m10 - m01) * s;
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  out[o] = x;
  out[o + 1] = y;
  out[o + 2] = z;
  out[o + 3] = w;
}
