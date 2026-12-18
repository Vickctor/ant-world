import {
  APHID_SEAT_FLOATS,
  type AphidColonyInfo,
  type AphidsInfo,
} from '@application/SimulationPort';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  Uint32BufferAttribute,
} from '../gfx/three';

const APHID_MODEL: AssetId<'prop'> = 'aphid';

/**
 * The aphids on the garden's plants (M1-07): each colony's aphids sit on the seats its plant
 * has for them (`AphidColonyInfo.seats`), as many as there are whole aphids, every one turned
 * by its seat (back away from the stalk, most head down). All of them are baked into one mesh,
 * rebuilt only when their number changes (every few garden hours) or the model arrives.
 */
export class AphidView {
  readonly object = new Group();
  readonly #loader: AssetLoader;
  readonly #mesh: Mesh;
  readonly #unsubscribe: () => void;
  #handle: AssetHandle<'prop'>;
  #info: AphidsInfo | null = null;
  #version = -1;
  #count = 0;

  constructor(loader: AssetLoader) {
    this.#loader = loader;
    this.object.name = 'Aphids';
    loader.retain(APHID_MODEL);
    this.#handle = loader.get(APHID_MODEL);
    this.#mesh = new Mesh(new BufferGeometry());
    this.#mesh.name = 'aphids';
    this.#mesh.castShadow = true;
    this.#mesh.receiveShadow = true;
    this.#mesh.visible = false;
    this.object.add(this.#mesh);
    this.#unsubscribe = loader.onChange(APHID_MODEL, (handle) => {
      this.#handle = handle;
      this.#build();
    });
  }

  /** Aphids drawn now. */
  get count(): number {
    return this.#count;
  }

  /** Shows the garden's aphids; does nothing while their version stays the same. */
  sync(aphids: AphidsInfo | null): void {
    const version = aphids?.version ?? -1;
    if (version === this.#version) return;
    this.#version = version;
    this.#info = aphids;
    this.#build();
  }

  dispose(): void {
    this.#unsubscribe();
    this.#mesh.geometry.dispose();
    this.#loader.release(APHID_MODEL);
    this.object.clear();
  }

  #build(): void {
    const data = this.#handle.data;
    const source = data.lods[0]?.geometry;
    this.#mesh.geometry.dispose();
    this.#mesh.material = data.material;
    let count = 0;
    for (const colony of shownColonies(this.#info)) {
      count += Math.min(colony.count, Math.floor(colony.seats.length / APHID_SEAT_FLOATS));
    }
    this.#count = source ? count : 0;
    this.#mesh.visible = this.#count > 0;
    this.#mesh.geometry =
      source && this.#count > 0 ? bakeSeats(source, this.#info, this.#count) : new BufferGeometry();
  }
}

/**
 * The colonies the ants have found (MS-04) on plants in sight (M5-02b); the others are there,
 * but nobody sees them now.
 */
function shownColonies(info: AphidsInfo | null): readonly AphidColonyInfo[] {
  return info?.colonies.filter((colony) => colony.known && colony.seen) ?? [];
}

/** One copy of `source` per seated aphid, turned and moved to its seat. */
// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy (M2-02b, ADR-0033): split it when you next change it
function bakeSeats(source: BufferGeometry, info: AphidsInfo | null, count: number): BufferGeometry {
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const uv = source.getAttribute('uv');
  const index = source.getIndex();
  const vertices = position.count;
  const indices = index ? index.count : vertices;
  const outPosition = new Float32Array(vertices * count * 3);
  const outNormal = new Float32Array(vertices * count * 3);
  const outUv = uv ? new Float32Array(vertices * count * 2) : null;
  const outIndex = new Uint32Array(indices * count);
  const rotated = new Float32Array(3);
  let k = 0;
  for (const colony of shownColonies(info)) {
    const seats = colony.seats;
    const shown = Math.min(colony.count, Math.floor(seats.length / APHID_SEAT_FLOATS));
    for (let a = 0; a < shown && k < count; a++, k++) {
      const s = a * APHID_SEAT_FLOATS;
      const base = k * vertices;
      for (let v = 0; v < vertices; v++) {
        const o = (base + v) * 3;
        rotate(seats, s + 3, position.getX(v), position.getY(v), position.getZ(v), rotated);
        outPosition[o] = (seats[s] ?? 0) + (rotated[0] ?? 0);
        outPosition[o + 1] = (seats[s + 1] ?? 0) + (rotated[1] ?? 0);
        outPosition[o + 2] = (seats[s + 2] ?? 0) + (rotated[2] ?? 0);
        if (normal) {
          rotate(seats, s + 3, normal.getX(v), normal.getY(v), normal.getZ(v), rotated);
          outNormal[o] = rotated[0] ?? 0;
          outNormal[o + 1] = rotated[1] ?? 1;
          outNormal[o + 2] = rotated[2] ?? 0;
        }
        if (uv && outUv) {
          outUv[(base + v) * 2] = uv.getX(v);
          outUv[(base + v) * 2 + 1] = uv.getY(v);
        }
      }
      for (let i = 0; i < indices; i++) {
        outIndex[k * indices + i] = base + (index ? index.getX(i) : i);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(outPosition, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(outNormal, 3));
  if (outUv) geometry.setAttribute('uv', new Float32BufferAttribute(outUv, 2));
  geometry.setIndex(new Uint32BufferAttribute(outIndex, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Rotates (x, y, z) by the quaternion at `q[at..at+3]` into `out`. */
function rotate(
  q: Float32Array,
  at: number,
  x: number,
  y: number,
  z: number,
  out: Float32Array,
): void {
  const qx = q[at] ?? 0;
  const qy = q[at + 1] ?? 0;
  const qz = q[at + 2] ?? 0;
  const qw = q[at + 3] ?? 1;
  // t = 2 (q × v); v' = v + w t + q × t
  const tx = 2 * (qy * z - qz * y);
  const ty = 2 * (qz * x - qx * z);
  const tz = 2 * (qx * y - qy * x);
  out[0] = x + qw * tx + (qy * tz - qz * ty);
  out[1] = y + qw * ty + (qz * tx - qx * tz);
  out[2] = z + qw * tz + (qx * ty - qy * tx);
}
