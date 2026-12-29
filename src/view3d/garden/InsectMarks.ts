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
import { dangerMarkShape, MARK_HEAD, preyMarkShape } from './insectMarkShapes';

/** Over the grass and the squads' flags: it is what a click there means. */
const RENDER_ORDER = 12;
/** An insect about this long (mm)… */
const INSECT_MM = 5;
/** …has its whole mark while it is this small on the screen, and none once this big (px). */
const SMALL_PX = 16;
const BIG_PX = 30;
/** A click this far (px) beside the mark's head still means it. */
const SLACK_PX = 2;

/** How much of its mark an insect `px` long on the screen has: 1 all, 0 none. */
export function markShare(px: number): number {
  return Math.min(1, Math.max(0, (BIG_PX - px) / (BIG_PX - SMALL_PX)));
}

/**
 * A small pin over each insect the ants know of (M8-14, ADR-0158), as big on the screen from
 * anywhere, so one is seen from the far view too; it shrinks away as the camera comes near. The
 * spider's is a red triangle. Two draws; allocates nothing per frame.
 */
export class InsectMarks {
  readonly object = new Group();
  readonly #prey: InstancedMesh;
  readonly #danger: InstancedMesh;
  readonly #material = new MeshBasicNodeMaterial();
  readonly #capacity: number;
  /** The marks drawn: the insect, its place in NDC, and its size (1 whole). */
  readonly #ids: Int32Array;
  readonly #places: Float32Array;
  #count = 0;
  #camera: PerspectiveCamera | null = null;
  #heightPx = 1;
  readonly #matrix = new Matrix4();
  readonly #ndc = new Vector3();
  readonly #size = new Vector3();

  constructor(capacity: number) {
    this.#capacity = capacity;
    this.#ids = new Int32Array(capacity);
    this.#places = new Float32Array(capacity * 3);
    this.#material.vertexColors = true;
    this.#material.side = DoubleSide;
    this.#material.transparent = true;
    this.#material.depthTest = false;
    this.#material.depthWrite = false;
    this.#material.fog = false;
    this.#prey = this.#mesh(preyMarkShape());
    this.#danger = this.#mesh(dangerMarkShape());
    this.object.name = 'InsectMarks';
    this.object.add(this.#prey, this.#danger);
  }

  /** Starts a frame's marks as `camera` stands, its world matrix up to date; none without one. */
  begin(camera: PerspectiveCamera | null, heightPx: number): void {
    this.#camera = camera;
    this.#heightPx = Math.max(1, heightPx);
    this.#count = 0;
    this.#prey.count = 0;
    this.#danger.count = 0;
  }

  /** The mark of insect `id`, drawn at `at` (world mm); `danger`: it hunts the ants. */
  add(id: number, at: Vector3, danger: boolean): void {
    const camera = this.#camera;
    if (!camera || this.#count >= this.#capacity) return;
    const depth = -this.#ndc.copy(at).applyMatrix4(camera.matrixWorldInverse).z;
    if (depth <= camera.near) return;
    const mmPerPx = (2 * depth) / ((camera.projectionMatrix.elements[5] ?? 1) * this.#heightPx);
    const share = markShare(INSECT_MM / mmPerPx);
    if (share <= 0) return;
    this.#ndc.applyMatrix4(camera.projectionMatrix);
    const n = this.#count++;
    this.#ids[n] = id;
    this.#places[n * 3] = this.#ndc.x;
    this.#places[n * 3 + 1] = this.#ndc.y;
    this.#places[n * 3 + 2] = share;
    const mesh = danger ? this.#danger : this.#prey;
    this.#matrix.compose(at, camera.quaternion, this.#size.setScalar(mmPerPx * share));
    mesh.setMatrixAt(mesh.count++, this.#matrix);
  }

  /** Ends the frame's marks. */
  end(): void {
    for (const mesh of [this.#prey, this.#danger]) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** The insect whose mark was drawn at (ndcX, ndcY) in the last frame, or −1. */
  pick(ndcX: number, ndcY: number): number {
    const halfPx = this.#heightPx / 2;
    const aspect = this.#camera?.aspect ?? 1;
    let best = -1;
    let nearest = Number.POSITIVE_INFINITY;
    for (let n = 0; n < this.#count; n++) {
      const share = this.#places[n * 3 + 2] ?? 0;
      const x = (ndcX - (this.#places[n * 3] ?? 0)) * halfPx * aspect;
      const y = (ndcY - (this.#places[n * 3 + 1] ?? 0)) * halfPx - MARK_HEAD.atPx * share;
      const away = Math.hypot(x, y);
      if (away > (MARK_HEAD.radiusPx + SLACK_PX) * share || away >= nearest) continue;
      nearest = away;
      best = this.#ids[n] ?? -1;
    }
    return best;
  }

  dispose(): void {
    for (const mesh of [this.#prey, this.#danger]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.#material.dispose();
  }

  #mesh(shape: BufferGeometry): InstancedMesh {
    const mesh = new InstancedMesh(shape, this.#material, this.#capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.renderOrder = RENDER_ORDER;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    return mesh;
  }
}
