import { copyHash } from '../assets/bakeCopies';
import {
  type BufferGeometry,
  type Color,
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  Vector3,
} from '../gfx/three';
import { heapSlots, SLOT_STRIDE } from './heapSlots';

/** A pile on a chamber's floor (slice mm). */
export interface FloorPile {
  /** The middle of the pile. */
  readonly x: number;
  readonly z: number;
  /** How far it spreads along the floor and into the slice before it stacks up. */
  readonly spreadX: number;
  readonly spreadZ: number;
  /** Room each piece takes on the floor (mm) and how high a layer stacks (mm). */
  readonly spacing: number;
  readonly layer: number;
  /** A pile filled through up to this height (mm) when full; without it, as high as it gets. */
  readonly highMm?: number;
  /** How much larger its pieces are than their shape; 1 without. */
  readonly pieceScale?: number;
}

/** How much the pieces of a pile differ in size (share, ±). */
const SIZE_SPREAD = 0.12;
/** How far a piece leans, at most (radians). */
const LEAN = 0.35;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Room for this many pieces at first; it doubles as the heap grows. */
const FIRST_ROOM = 16;

/**
 * A heap of like things on a chamber's floor (MR-03): one instanced mesh, laid out again only
 * when the heap changes, the same way every time.
 */
export class Heap {
  mesh: InstancedMesh;
  readonly #name: string;
  readonly #pile: FloorPile;
  readonly #floorAt: (x: number) => number;
  /** The places in a pile of a set height (`highMm`), as they are taken; null for the others. */
  readonly #slots: Float32Array | null;

  constructor(
    name: string,
    shape: BufferGeometry,
    material: Material,
    pile: FloorPile,
    floorAt: (x: number) => number,
  ) {
    this.#name = name;
    this.#pile = pile;
    this.#floorAt = floorAt;
    this.#slots = pile.highMm ? heapSlots(pile, pile.highMm) : null;
    this.mesh = this.#roomFor(shape, material, FIRST_ROOM);
  }

  get count(): number {
    return this.mesh.visible ? this.mesh.count : 0;
  }

  /** How many pieces fill a pile of a set height; without one there is no end to it. */
  get room(): number {
    return this.#slots ? this.#slots.length / SLOT_STRIDE : Number.POSITIVE_INFINITY;
  }

  /**
   * Lays `sizes.length` pieces from the pile's middle out: a few lie side by side on the floor;
   * more than one layer's room heaps up into a mound as high in the middle as needed. A pile of
   * a set height takes no more than its `room`. The pieces' colours are drawn from `colors`.
   */
  lay(sizes: readonly number[], colors: readonly Color[] = []): void {
    const count = Math.min(sizes.length, this.room);
    if (count > this.mesh.instanceMatrix.count) this.#grow(count);
    const { mesh } = this;
    mesh.visible = count > 0;
    mesh.count = count;
    const { pieceScale = 1 } = this.#pile;
    const [at, turn, size, matrix] = [
      new Vector3(),
      new Quaternion(),
      new Vector3(),
      new Matrix4(),
    ];
    for (let k = 0; k < count; k++) {
      this.#place(k, count, at);
      leaning(k, turn);
      size.setScalar(pieceScale * (sizes[k] ?? 1) * (1 + SIZE_SPREAD * (2 * copyHash(k, 1) - 1)));
      mesh.setMatrixAt(k, matrix.compose(at, turn, size));
      const color = colors[Math.floor(copyHash(k, 5) * colors.length)];
      if (color) mesh.setColorAt(k, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** Frees the instances; the shape and the material are the owner's. */
  dispose(): void {
    this.mesh.dispose();
  }

  /** Where piece `k` of `count` lies (slice mm). */
  #place(k: number, count: number, at: Vector3): void {
    const { x, z, spreadX, spreadZ, spacing, layer } = this.#pile;
    if (this.#slots) {
      const [dx = 0, dz = 0, up = 0] = this.#slots.subarray(k * SLOT_STRIDE);
      at.set(x + dx, this.#floorAt(x + dx) + up, z + dz);
      return;
    }
    const perLayer = Math.max(1, (Math.PI * spreadX * spreadZ) / (spacing * spacing));
    const fill = count / perLayer;
    const reach = Math.sqrt(Math.min(1, fill));
    // A paraboloid holds half its cylinder: this high, it holds what one layer cannot.
    const mound = 2 * layer * Math.max(0, fill - 1);
    const r = Math.sqrt((k + 0.5) / count);
    const angle = k * GOLDEN_ANGLE;
    at.x = x + r * reach * spreadX * Math.cos(angle);
    at.y = this.#floorAt(at.x) + mound * (1 - r * r);
    at.z = z + r * reach * spreadZ * Math.sin(angle);
  }

  #grow(count: number): void {
    const old = this.mesh;
    const material = old.material as Material;
    this.mesh = this.#roomFor(old.geometry, material, 2 ** Math.ceil(Math.log2(count)));
    old.parent?.add(this.mesh);
    old.removeFromParent();
    old.dispose();
  }

  #roomFor(shape: BufferGeometry, material: Material, room: number): InstancedMesh {
    const mesh = new InstancedMesh(shape, material, room);
    mesh.name = this.#name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // Its bounds are the shape's alone; the slice is always looked at whole.
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    return mesh;
  }
}

const AXIS = new Vector3();
const UP = new Vector3(0, 1, 0);
const TIPPED = new Quaternion();

/** Piece `k`'s turn: any way round, and leaning a little on the ones under it. */
function leaning(k: number, out: Quaternion): void {
  const way = copyHash(k, 3) * Math.PI * 2;
  AXIS.set(Math.cos(way), 0, Math.sin(way));
  TIPPED.setFromAxisAngle(AXIS, LEAN * copyHash(k, 4));
  out.setFromAxisAngle(UP, copyHash(k, 2) * Math.PI * 2).premultiply(TIPPED);
}
