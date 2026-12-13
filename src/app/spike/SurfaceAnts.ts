import type { Rng } from '@domain/core/Rng';
import { CROWD_FLOATS_PER_ANT, CROWD_LOOK_BYTES } from '@view3d/crowd/AntCrowdView';
import type { BoneTableData, ClipRange } from '@view3d/crowd/antRig';
import { writeQuaternionFromBasis } from '@view3d/crowd/basisQuaternion';
import type { GroundCircle } from './gardenProps';

/** The ground the ants walk on: height and unit normal at (x, z), mm. */
export interface WalkableGround {
  heightAt(x: number, z: number): number;
  normalAt(x: number, z: number, out: Float32Array, offset?: number): void;
}

/** Where the surface ants roam: a square around the patch centre and a crowd centre. */
export interface SurfaceRoam {
  readonly halfMm: number;
  /** The nest entrance: most ants start around it. */
  readonly centre: readonly [number, number];
  /** Start radius around the entrance; a few foragers start anywhere. */
  readonly spreadMm: number;
  /** Stones and plants to walk around. */
  readonly obstacles: readonly GroundCircle[];
}

const WALK_SPEED_MM_S = 9;
const CROSSFADE_S = 0.15;
const SIZE_VARIATION = 0.07;
const WARM_SHARE = 0.1;
const FORAGER_SHARE = 0.25;

/**
 * Stand-in for the colony on the garden surface in the render measurement: ants walk over
 * the uneven ground, their belly on the surface normal, go round stones and plants and pause
 * now and then. It writes the crowd's instance array directly, as the snapshot reader will
 * (M1-02). Structure of arrays, nothing allocated per frame.
 */
export class SurfaceAnts {
  readonly count: number;
  readonly #ground: WalkableGround;
  readonly #roam: SurfaceRoam;
  readonly #walk: ClipRange;
  readonly #idle: ClipRange;
  readonly #strideMm: number;

  readonly #x: Float32Array;
  readonly #z: Float32Array;
  readonly #heading: Float32Array;
  readonly #turnRate: Float32Array;
  readonly #scale: Float32Array;
  readonly #walking: Uint8Array;
  readonly #stateTimer: Float32Array;
  readonly #walkPhase: Float32Array;
  readonly #idlePhase: Float32Array;
  readonly #fade: Float32Array;
  readonly #normal = new Float32Array(3);
  readonly #rng: Rng;

  constructor(
    count: number,
    ground: WalkableGround,
    roam: SurfaceRoam,
    model: { table: BoneTableData; scale: number },
    rng: Rng,
  ) {
    const { table, scale } = model;
    this.count = count;
    this.#ground = ground;
    this.#roam = roam;
    this.#walk = table.clips.walk;
    this.#idle = table.clips.idle;
    this.#strideMm = table.strideLengthMm * scale;
    this.#rng = rng;
    this.#x = new Float32Array(count);
    this.#z = new Float32Array(count);
    this.#heading = new Float32Array(count);
    this.#turnRate = new Float32Array(count);
    this.#scale = new Float32Array(count);
    this.#walking = new Uint8Array(count);
    this.#stateTimer = new Float32Array(count);
    this.#walkPhase = new Float32Array(count);
    this.#idlePhase = new Float32Array(count);
    this.#fade = new Float32Array(count).fill(1);

    const [cx, cz] = roam.centre;
    for (let i = 0; i < count; i++) {
      let x = cx;
      let z = cz;
      for (let attempt = 0; attempt < 20; attempt++) {
        if (rng.chance(FORAGER_SHARE)) {
          x = (rng.float() * 2 - 1) * roam.halfMm;
          z = (rng.float() * 2 - 1) * roam.halfMm;
        } else {
          const angle = rng.float() * Math.PI * 2;
          const radius = roam.spreadMm * Math.sqrt(rng.float());
          x = cx + Math.cos(angle) * radius;
          z = cz + Math.sin(angle) * radius;
        }
        if (this.#free(x, z)) break;
      }
      this.#x[i] = x;
      this.#z[i] = z;
      this.#heading[i] = rng.float() * Math.PI * 2;
      this.#scale[i] = scale * (1 + (rng.float() * 2 - 1) * SIZE_VARIATION);
      this.#walking[i] = rng.chance(0.8) ? 1 : 0;
      this.#stateTimer[i] = 1 + rng.float() * 4;
      this.#turnRate[i] = (rng.float() * 2 - 1) * 1.2;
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
    const half = this.#roam.halfMm;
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
      const x = this.#x[i] ?? 0;
      const z = this.#z[i] ?? 0;
      if (walking) {
        heading += (this.#turnRate[i] ?? 0) * dt;
        const step = WALK_SPEED_MM_S * dt;
        let nx = x + Math.cos(heading) * step;
        let nz = z + Math.sin(heading) * step;
        if (nx < -half || nx > half) {
          heading = Math.PI - heading;
          nx = Math.min(half, Math.max(-half, nx));
        }
        if (nz < -half || nz > half) {
          heading = -heading;
          nz = Math.min(half, Math.max(-half, nz));
        }
        if (this.#free(nx, nz)) {
          this.#x[i] = nx;
          this.#z[i] = nz;
        } else {
          // Blocked: turn away and try again next frame.
          heading += Math.PI * (0.5 + this.#rng.float());
        }
        this.#walkPhase[i] = ((this.#walkPhase[i] ?? 0) + step / this.#strideMm) % 1;
      } else {
        this.#idlePhase[i] = ((this.#idlePhase[i] ?? 0) + dt / (this.#idle.frames / 60)) % 1;
      }
      this.#heading[i] = heading;
      this.#write(i, instances, heading, walking, fade);
    }
  }

  #free(x: number, z: number): boolean {
    const obstacles = this.#roam.obstacles;
    for (let k = 0; k < obstacles.length; k++) {
      const c = obstacles[k];
      if (c && (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < c.radius * c.radius) {
        return false;
      }
    }
    return true;
  }

  #write(i: number, out: Float32Array, heading: number, walking: boolean, fade: number): void {
    const x = this.#x[i] ?? 0;
    const z = this.#z[i] ?? 0;
    const o = i * CROWD_FLOATS_PER_ANT;
    out[o] = x;
    out[o + 1] = this.#ground.heightAt(x, z);
    out[o + 2] = z;
    out[o + 3] = this.#scale[i] ?? 1;

    // Basis: up u = ground normal, forward f = heading projected onto the ground plane,
    // left l = u × f.
    const n = this.#normal;
    this.#ground.normalAt(x, z, n);
    const ux = n[0] ?? 0;
    const uy = n[1] ?? 1;
    const uz = n[2] ?? 0;
    const hx = Math.cos(heading);
    const hz = Math.sin(heading);
    const along = hx * ux + hz * uz;
    let fx = hx - along * ux;
    let fy = -along * uy;
    let fz = hz - along * uz;
    const length = Math.hypot(fx, fy, fz) || 1;
    fx /= length;
    fy /= length;
    fz /= length;
    const lx = uy * fz - uz * fy;
    const ly = uz * fx - ux * fz;
    const lz = ux * fy - uy * fx;
    writeQuaternionFromBasis(out, o + 4, lx, ly, lz, ux, uy, uz, fx, fy, fz);

    const walkFrame = this.#walk.start + Math.floor((this.#walkPhase[i] ?? 0) * this.#walk.frames);
    const idleFrame = this.#idle.start + Math.floor((this.#idlePhase[i] ?? 0) * this.#idle.frames);
    out[o + 8] = walking ? idleFrame : walkFrame;
    out[o + 9] = walking ? walkFrame : idleFrame;
    out[o + 10] = fade;
    out[o + 11] = 0.5;
  }
}
