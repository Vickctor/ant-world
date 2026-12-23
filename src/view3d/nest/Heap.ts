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
    this.mesh = this.#roomFor(shape, material, FIRST_ROOM);
  }

  get count(): number {
    return this.mesh.visible ? this.mesh.count : 0;
  }

  /**
   * Lays `sizes.length` pieces from the pile's middle out: a few lie side by side on the floor;
   * more than one layer's room heaps up into a mound as high in the middle as needed.
   */
  lay(sizes: readonly number[], color?: Color): void {
    const count = sizes.length;
    if (count > this.mesh.instanceMatrix.count) this.#grow(count);
    const { mesh } = this;
    mesh.visible = count > 0;
    mesh.count = count;
    const { x, z, spreadX, spreadZ, spacing, layer } = this.#pile;
    const perLayer = Math.max(1, (Math.PI * spreadX * spreadZ) / (spacing * spacing));
    const fill = count / perLayer;
    const reach = Math.sqrt(Math.min(1, fill));
    // A paraboloid holds half its cylinder: this high, it holds what one layer cannot.
    const mound = 2 * layer * Math.max(0, fill - 1);
    const [at, turn, size, matrix] = [
      new Vector3(),
      new Quaternion(),
      new Vector3(),
      new Matrix4(),
    ];
    for (let k = 0; k < count; k++) {
      const r = Math.sqrt((k + 0.5) / count);
      const angle = k * GOLDEN_ANGLE;
      at.set(
        x + r * reach * spreadX * Math.cos(angle),
        0,
        z + r * reach * spreadZ * Math.sin(angle),
      );
      at.y = this.#floorAt(at.x) + mound * (1 - r * r);
      leaning(k, turn);
      size.setScalar((sizes[k] ?? 1) * (1 + SIZE_SPREAD * (2 * copyHash(k, 1) - 1)));
      mesh.setMatrixAt(k, matrix.compose(at, turn, size));
      if (color) mesh.setColorAt(k, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** Frees the instances; the shape and the material are the owner's. */
  dispose(): void {
    this.mesh.dispose();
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
