import type { GroundVeil } from '../gfx/GardenVeil';
import type { GrassParting } from '../gfx/GrassParting';
import { GrassMaterial } from '../gfx/materials/GrassMaterial';
import type { SeasonLook } from '../gfx/SeasonLook';
import { Frustum, Group, Matrix4, type PerspectiveCamera, Vector3 } from '../gfx/three';
import { grassFade, grassKeep, grassWidthBoost } from './grassLod';
import { GRASS_TUFT_HEIGHT_MM, type GrassTufts } from './grassTuft';
import { GRASS_FLOATS_PER_TUFT, TuftBatch } from './TuftBatch';

export { GRASS_FLOATS_PER_TUFT } from './TuftBatch';

/** Beyond these distances from the camera a tuft is drawn with fewer joints (mm). */
const CLOSE_TUFTS_MM = 140;
const NEAR_TUFTS_MM = 520;

/**
 * The lawn: every grass tuft in three draw calls (docs/ASSETS.md, "Fű"), the nearer the more
 * joints. When the camera moves, the CPU packs the tufts that are in view and survive the
 * distance thinning into the instance buffers; while it stands still, nothing is redone. Nothing
 * is allocated per frame. The grass receives shadows but casts none (medium tier).
 */
export class GrassField {
  readonly object = new Group();
  readonly capacity: number;
  readonly #source: Float32Array;
  readonly #rank: Float32Array;
  readonly #close: TuftBatch;
  readonly #near: TuftBatch;
  readonly #far: TuftBatch;
  readonly #material: GrassMaterial;
  readonly #frustum = new Frustum();
  readonly #eye = new Vector3();
  readonly #viewProjection = new Matrix4();
  readonly #lastCamera = new Float64Array(32);
  #count = 0;
  #dirty = true;

  constructor(
    tufts: GrassTufts,
    capacity: number,
    veil: GroundVeil | null = null,
    look: SeasonLook | null = null,
    parting: GrassParting | null = null,
  ) {
    this.#material = new GrassMaterial(veil, look, parting);
    this.capacity = capacity;
    this.#source = new Float32Array(capacity * GRASS_FLOATS_PER_TUFT);
    this.#rank = new Float32Array(capacity);
    this.#close = new TuftBatch(tufts.close, capacity, this.#material);
    this.#near = new TuftBatch(tufts.near, capacity, this.#material);
    this.#far = new TuftBatch(tufts.far, capacity, this.#material);
    this.object.add(this.#close.object, this.#near.object, this.#far.object);
    this.object.name = 'Grass';
  }

  /** Every tuft of the lawn, drawn or not. */
  get tuftCount(): number {
    return this.#count;
  }

  /** Tufts in view after culling and thinning. */
  get visibleCount(): number {
    return this.#close.count + this.#near.count + this.#far.count;
  }

  get triangleCount(): number {
    return this.#close.triangleCount + this.#near.triangleCount + this.#far.triangleCount;
  }

  /** Replaces every tuft; `rank` is a fixed uniform [0, 1) number per tuft for thinning. */
  setTufts(data: Float32Array, rank: Float32Array, count: number): void {
    this.#count = Math.min(count, this.capacity);
    this.#source.set(data.subarray(0, this.#count * GRASS_FLOATS_PER_TUFT));
    this.#rank.set(rank.subarray(0, this.#count));
    this.#dirty = true;
  }

  setTime(seconds: number): void {
    this.#material.time.value = seconds;
  }

  /** How much dew lies on the blades (M1-12): 0 … 1. */
  setDew(dew: number): void {
    this.#material.dew.value = dew;
  }

  /** Once per frame, after the camera moved: re-packs the visible tufts if needed. */
  update(camera: PerspectiveCamera): void {
    if (!this.object.visible || (!this.#dirty && !this.#cameraMoved(camera))) {
      return;
    }
    this.#dirty = false;
    this.#viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.#frustum.setFromProjectionMatrix(this.#viewProjection, camera.coordinateSystem);
    const eye = this.#eye.setFromMatrixPosition(camera.matrixWorld);
    const source = this.#source;
    this.#close.begin();
    this.#near.begin();
    this.#far.begin();
    for (let i = 0; i < this.#count; i++) {
      const o = i * GRASS_FLOATS_PER_TUFT;
      const x = source[o] ?? 0;
      const height = source[o + 4] ?? 1;
      const y = (source[o + 1] ?? 0) + GRASS_TUFT_HEIGHT_MM * 0.45 * height;
      const z = source[o + 2] ?? 0;
      if (!this.#inView(x, y, z, GRASS_TUFT_HEIGHT_MM * 0.75 * height + 4)) continue;
      const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      const keep = grassKeep(distance);
      const fade = grassFade(this.#rank[i] ?? 0, keep);
      if (fade <= 0) continue;
      const batch = this.#batchAt(distance);
      batch.pack(source, o, height * fade, grassWidthBoost(keep));
    }
    this.#close.show();
    this.#near.show();
    this.#far.show();
  }

  #batchAt(distance: number): TuftBatch {
    if (distance < CLOSE_TUFTS_MM) return this.#close;
    return distance < NEAR_TUFTS_MM ? this.#near : this.#far;
  }

  /** Whether a ball of `radius` at (x, y, z) reaches into the camera's view. */
  #inView(x: number, y: number, z: number, radius: number): boolean {
    const planes = this.#frustum.planes;
    for (let p = 0; p < planes.length; p++) {
      const plane = planes[p];
      if (!plane) continue;
      const { normal, constant } = plane;
      if (normal.x * x + normal.y * y + normal.z * z + constant < -radius) return false;
    }
    return true;
  }

  dispose(): void {
    this.#close.dispose();
    this.#near.dispose();
    this.#far.dispose();
    this.#material.dispose();
  }

  #cameraMoved(camera: PerspectiveCamera): boolean {
    const world = camera.matrixWorld.elements;
    const projection = camera.projectionMatrix.elements;
    const last = this.#lastCamera;
    let moved = false;
    for (let k = 0; k < 16; k++) {
      const a = world[k] ?? 0;
      const b = projection[k] ?? 0;
      if (last[k] !== a || last[k + 16] !== b) {
        moved = true;
        last[k] = a;
        last[k + 16] = b;
      }
    }
    return moved;
  }
}
