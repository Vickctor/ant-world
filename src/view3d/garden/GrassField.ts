import type { GroundVeil } from '../gfx/GardenVeil';
import { GrassMaterial } from '../gfx/materials/GrassMaterial';
import type { SeasonLook } from '../gfx/SeasonLook';
import {
  BufferAttribute,
  Frustum,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  Vector3,
} from '../gfx/three';
import { grassFade, grassKeep, grassWidthBoost } from './grassLod';
import { GRASS_TUFT_HEIGHT_MM, type GrassTuftMesh } from './grassTuft';

/** Floats per tuft: x, y, z (mm), rotation; height scale, width scale, dryness, wind phase. */
export const GRASS_FLOATS_PER_TUFT = 8;

/**
 * The lawn: every grass tuft in one draw call (docs/ASSETS.md, "Fű"). When the camera moves,
 * the CPU packs the tufts that are in view and survive the distance thinning into the
 * instance buffer; while it stands still, nothing is redone. Nothing is allocated per frame.
 * The grass receives shadows but casts none (medium tier).
 */
export class GrassField {
  readonly object: Mesh;
  readonly capacity: number;
  readonly #trianglesPerTuft: number;
  readonly #source: Float32Array;
  readonly #rank: Float32Array;
  readonly #instances: Float32Array;
  readonly #buffer: InstancedInterleavedBuffer;
  readonly #geometry: InstancedBufferGeometry;
  readonly #material: GrassMaterial;
  readonly #frustum = new Frustum();
  readonly #eye = new Vector3();
  readonly #viewProjection = new Matrix4();
  readonly #lastCamera = new Float64Array(32);
  #count = 0;
  #visible = 0;
  #dirty = true;

  constructor(
    tuft: GrassTuftMesh,
    capacity: number,
    veil: GroundVeil | null = null,
    look: SeasonLook | null = null,
  ) {
    this.#material = new GrassMaterial(veil, look);
    this.capacity = capacity;
    this.#trianglesPerTuft = tuft.positions.length / 9;
    this.#source = new Float32Array(capacity * GRASS_FLOATS_PER_TUFT);
    this.#rank = new Float32Array(capacity);
    this.#instances = new Float32Array(capacity * GRASS_FLOATS_PER_TUFT);

    const geometry = new InstancedBufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(tuft.positions, 3));
    geometry.setAttribute('normal', new BufferAttribute(tuft.normals, 3));
    geometry.setAttribute('bladeT', new BufferAttribute(tuft.bladeT, 1));
    this.#buffer = new InstancedInterleavedBuffer(this.#instances, GRASS_FLOATS_PER_TUFT, 1);
    geometry.setAttribute('iTuftA', new InterleavedBufferAttribute(this.#buffer, 4, 0));
    geometry.setAttribute('iTuftB', new InterleavedBufferAttribute(this.#buffer, 4, 4));
    geometry.instanceCount = 0;
    this.#geometry = geometry;

    this.object = new Mesh(geometry, this.#material);
    this.object.frustumCulled = false;
    this.object.castShadow = false;
    this.object.receiveShadow = true;
    this.object.name = 'Grass';
  }

  /** Every tuft of the lawn, drawn or not. */
  get tuftCount(): number {
    return this.#count;
  }

  /** Tufts in view after culling and thinning. */
  get visibleCount(): number {
    return this.#visible;
  }

  get triangleCount(): number {
    return this.#visible * this.#trianglesPerTuft;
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
    let visible = 0;

    for (let i = 0; i < this.#count; i++) {
      const o = i * GRASS_FLOATS_PER_TUFT;
      const x = source[o] ?? 0;
      const height = source[o + 4] ?? 1;
      const y = (source[o + 1] ?? 0) + GRASS_TUFT_HEIGHT_MM * 0.45 * height;
      const z = source[o + 2] ?? 0;
      if (!this.#inView(x, y, z, GRASS_TUFT_HEIGHT_MM * 0.75 * height + 4)) continue;
      const keep = grassKeep(Math.hypot(x - eye.x, y - eye.y, z - eye.z));
      const fade = grassFade(this.#rank[i] ?? 0, keep);
      if (fade <= 0) continue;
      this.#pack(o, visible * GRASS_FLOATS_PER_TUFT, height * fade, grassWidthBoost(keep));
      visible++;
    }
    this.#show(visible);
  }

  /** Only the packed tufts go to the GPU, and only when they were packed anew (M7-02c3). */
  #show(visible: number): void {
    this.#visible = visible;
    this.#geometry.instanceCount = visible;
    this.#buffer.clearUpdateRanges();
    this.#buffer.addUpdateRange(0, visible * GRASS_FLOATS_PER_TUFT);
    if (visible > 0) this.#buffer.needsUpdate = true;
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

  /** Copies the tuft at `from` of the source to `to` of the instances, at its drawn size. */
  #pack(from: number, to: number, height: number, widthBoost: number): void {
    const source = this.#source;
    const out = this.#instances;
    out[to] = source[from] ?? 0;
    out[to + 1] = source[from + 1] ?? 0;
    out[to + 2] = source[from + 2] ?? 0;
    out[to + 3] = source[from + 3] ?? 0;
    out[to + 4] = height;
    out[to + 5] = (source[from + 5] ?? 1) * widthBoost;
    out[to + 6] = source[from + 6] ?? 0;
    out[to + 7] = source[from + 7] ?? 0;
  }

  dispose(): void {
    this.#geometry.dispose();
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
