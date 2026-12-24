import {
  APHID_SEAT_FLOATS,
  type AphidColonyInfo,
  type AphidsInfo,
} from '@application/SimulationPort';
import type { AssetHandle, AssetId, AssetLoader } from '../assets/AssetLoader';
import { type Attribute, copiedIndex } from '../assets/bakeCopies';
import { BufferGeometry, Float32BufferAttribute, Group, Mesh } from '../gfx/three';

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
  /** Which plants' aphids the mesh shows, and how many of each. */
  #shown = '';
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

  /** Shows the garden's aphids; does nothing while the same ones are seen. */
  sync(aphids: AphidsInfo | null): void {
    const version = aphids?.version ?? -1;
    if (version === this.#version) return;
    this.#version = version;
    this.#info = aphids;
    const shown = shownColonies(aphids)
      .map(({ plant, count }) => `${plant}:${count}`)
      .join();
    if (shown === this.#shown) return;
    this.#shown = shown;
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
function bakeSeats(source: BufferGeometry, info: AphidsInfo | null, count: number): BufferGeometry {
  const vertices = source.getAttribute('position').count;
  const uv = source.getAttribute('uv');
  const position = new Float32Array(vertices * count * 3);
  const normal = new Float32Array(vertices * count * 3);
  const uvs = new Float32Array(uv ? vertices * count * 2 : 0);
  let k = 0;
  for (const { seats, count: aphids } of shownColonies(info)) {
    const shown = Math.min(aphids, Math.floor(seats.length / APHID_SEAT_FLOATS));
    for (let a = 0; a < shown && k < count; a++, k++) {
      const seat = a * APHID_SEAT_FLOATS;
      writeTurned(source.getAttribute('position'), seats, seat, true, position, k * vertices);
      writeTurned(source.getAttribute('normal'), seats, seat, false, normal, k * vertices);
      for (let v = 0; v < (uv?.count ?? 0); v++) {
        uvs[(k * vertices + v) * 2] = uv?.getX(v) ?? 0;
        uvs[(k * vertices + v) * 2 + 1] = uv?.getY(v) ?? 0;
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  if (uv) geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(copiedIndex(source, vertices, count));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Writes `from`, turned by the seat's quaternion and, if `move`, put in its place. */
function writeTurned(
  from: Attribute,
  seats: Float32Array,
  seat: number,
  move: boolean,
  out: Float32Array,
  first: number,
): void {
  const turned = new Float32Array(3);
  for (let v = 0; v < from.count; v++) {
    rotate(seats, seat + 3, from.getX(v), from.getY(v), from.getZ(v), turned);
    for (let c = 0; c < 3; c++) {
      out[(first + v) * 3 + c] = (turned[c] ?? 0) + (move ? (seats[seat + c] ?? 0) : 0);
    }
  }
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
