import {
  type BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  type PerspectiveCamera,
  Vector3,
} from '../gfx/three';
import { MARK_HEAD } from './pinShapes';

/** Over the grass and the squads' flags: it is what a click there means. */
const RENDER_ORDER = 12;
/** A thing about this long (mm), an insect or a berry… */
const THING_MM = 5;
/** …has its whole mark while it is this small on the screen, and none once this big (px). */
const SMALL_PX = 16;
const BIG_PX = 30;
/** A click this far (px) beside the mark's head still means it. */
const SLACK_PX = 2;

/** How much of its mark a thing `px` long on the screen has: 1 all, 0 none. */
export function markShare(px: number): number {
  return Math.min(1, Math.max(0, (BIG_PX - px) / (BIG_PX - SMALL_PX)));
}

/**
 * Small pins over things the ants know of: the insects (M8-14, ADR-0158) and the plants' food
 * (M8-18, ADR-0162). A pin is as big on the screen from anywhere, so one is seen from the far
 * view too; it shrinks away as the camera comes near. A draw for each shape; allocates nothing
 * per frame.
 */
export class PinMarks {
  readonly object = new Group();
  readonly #meshes: readonly InstancedMesh[];
  readonly #material = new MeshBasicNodeMaterial();
  readonly #capacity: number;
  /** The marks drawn: the thing, its place in NDC, and its size (1 whole). */
  readonly #ids: Int32Array;
  readonly #places: Float32Array;
  #count = 0;
  #camera: PerspectiveCamera | null = null;
  #heightPx = 1;
  readonly #matrix = new Matrix4();
  readonly #ndc = new Vector3();
  readonly #size = new Vector3();

  /** `shapes`: the pins there are, which it owns; `lift`: draws them over those of a smaller one. */
  constructor(capacity: number, shapes: readonly BufferGeometry[], lift = 0) {
    this.#capacity = capacity;
    this.#ids = new Int32Array(capacity);
    this.#places = new Float32Array(capacity * 3);
    this.#material.vertexColors = true;
    this.#material.side = DoubleSide;
    this.#material.transparent = true;
    this.#material.depthTest = false;
    this.#material.depthWrite = false;
    this.#material.fog = false;
    this.#meshes = shapes.map((shape) => this.#mesh(shape, RENDER_ORDER + lift));
    this.object.name = 'PinMarks';
    this.object.add(...this.#meshes);
  }

  /** Starts a frame's marks as `camera` stands, its world matrix up to date; none without one. */
  begin(camera: PerspectiveCamera | null, heightPx: number): void {
    this.#camera = camera;
    this.#heightPx = Math.max(1, heightPx);
    this.#count = 0;
    for (const mesh of this.#meshes) mesh.count = 0;
  }

  /**
   * The mark of thing `id`, drawn at `at` (world mm), in the shape of index `shape`; `least`: how
   * much of it stays however near the camera comes.
   */
  add(id: number, at: Vector3, shape = 0, least = 0): void {
    const camera = this.#camera;
    const mesh = this.#meshes[shape];
    if (!camera || !mesh || this.#count >= this.#capacity) return;
    const depth = -this.#ndc.copy(at).applyMatrix4(camera.matrixWorldInverse).z;
    if (depth <= camera.near) return;
    const mmPerPx = (2 * depth) / ((camera.projectionMatrix.elements[5] ?? 1) * this.#heightPx);
    const share = Math.max(least, markShare(THING_MM / mmPerPx));
    if (share <= 0) return;
    this.#ndc.applyMatrix4(camera.projectionMatrix);
    const n = this.#count++;
    this.#ids[n] = id;
    this.#places[n * 3] = this.#ndc.x;
    this.#places[n * 3 + 1] = this.#ndc.y;
    this.#places[n * 3 + 2] = share;
    this.#matrix.compose(at, camera.quaternion, this.#size.setScalar(mmPerPx * share));
    mesh.setMatrixAt(mesh.count++, this.#matrix);
  }

  /** Ends the frame's marks. */
  end(): void {
    for (const mesh of this.#meshes) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * The thing whose mark was drawn at (ndcX, ndcY) in the last frame, or −1; `reach`: from how
   * many times as far as the mouse (a finger's, M8-16).
   */
  pick(ndcX: number, ndcY: number, reach = 1): number {
    const halfPx = this.#heightPx / 2;
    const aspect = this.#camera?.aspect ?? 1;
    let best = -1;
    let nearest = Number.POSITIVE_INFINITY;
    for (let n = 0; n < this.#count; n++) {
      const share = this.#places[n * 3 + 2] ?? 0;
      const x = (ndcX - (this.#places[n * 3] ?? 0)) * halfPx * aspect;
      const y = (ndcY - (this.#places[n * 3 + 1] ?? 0)) * halfPx - MARK_HEAD.atPx * share;
      const away = Math.hypot(x, y);
      if (away > (MARK_HEAD.radiusPx + SLACK_PX) * share * reach || away >= nearest) continue;
      nearest = away;
      best = this.#ids[n] ?? -1;
    }
    return best;
  }

  dispose(): void {
    for (const mesh of this.#meshes) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#material.dispose();
  }

  #mesh(shape: BufferGeometry, order: number): InstancedMesh {
    const mesh = new InstancedMesh(shape, this.#material, this.#capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    return mesh;
  }
}
