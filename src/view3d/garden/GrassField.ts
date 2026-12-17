import type { GardenVeil } from '../gfx/GardenVeil';
import { GrassMaterial } from '../gfx/materials/GrassMaterial';
import type { SeasonLook } from '../gfx/SeasonLook';
import {
  BufferAttribute,
  DynamicDrawUsage,
  Frustum,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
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
  readonly #viewProjection = new Matrix4();
  readonly #lastCamera = new Float64Array(32);
  #count = 0;
  #visible = 0;
  #dirty = true;

  constructor(
    tuft: GrassTuftMesh,
    capacity: number,
    veil: GardenVeil | null = null,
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
    this.#buffer.setUsage(DynamicDrawUsage);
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
  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
  update(camera: PerspectiveCamera): void {
    if (!this.object.visible || (!this.#dirty && !this.#cameraMoved(camera))) {
      return;
    }
    this.#dirty = false;
    this.#viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.#frustum.setFromProjectionMatrix(this.#viewProjection, camera.coordinateSystem);
    const planes = this.#frustum.planes;
    const eye = camera.matrixWorld.elements;
    const ex = eye[12] ?? 0;
    const ey = eye[13] ?? 0;
    const ez = eye[14] ?? 0;
    const source = this.#source;
    const out = this.#instances;
    let visible = 0;

    for (let i = 0; i < this.#count; i++) {
      const o = i * GRASS_FLOATS_PER_TUFT;
      const x = source[o] ?? 0;
      const height = source[o + 4] ?? 1;
      const y = (source[o + 1] ?? 0) + GRASS_TUFT_HEIGHT_MM * 0.45 * height;
      const z = source[o + 2] ?? 0;
      const radius = GRASS_TUFT_HEIGHT_MM * 0.75 * height + 4;
      let inside = true;
      for (let p = 0; p < 6; p++) {
        const plane = planes[p];
        if (
          plane &&
          plane.normal.x * x + plane.normal.y * y + plane.normal.z * z + plane.constant < -radius
        ) {
          inside = false;
          break;
        }
      }
      if (!inside) continue;

      const keep = grassKeep(Math.hypot(x - ex, y - ey, z - ez));
      const fade = grassFade(this.#rank[i] ?? 0, keep);
      if (fade <= 0) continue;

      const w = visible * GRASS_FLOATS_PER_TUFT;
      out[w] = x;
      out[w + 1] = source[o + 1] ?? 0;
      out[w + 2] = z;
      out[w + 3] = source[o + 3] ?? 0;
      out[w + 4] = height * fade;
      out[w + 5] = (source[o + 5] ?? 1) * grassWidthBoost(keep);
      out[w + 6] = source[o + 6] ?? 0;
      out[w + 7] = source[o + 7] ?? 0;
      visible++;
    }
    this.#visible = visible;
    this.#geometry.instanceCount = visible;
    this.#buffer.needsUpdate = true;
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
