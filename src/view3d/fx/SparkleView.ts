import { Group, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial } from '../gfx/three';
import { SPARK_LOOKS, type SparkKind, type SparkState, sparkAt } from './sparkLook';

/** Drawn over the grass and the soil, like the trails: a feedback has to be seen. */
const RENDER_ORDER = 30;
/**
 * Up to this far from the eye (mm) a spark has its own size; farther it grows with the
 * distance, up to `MAX_GROWTH` times, so it is not lost from the whole garden's view.
 */
const TRUE_SIZE_MM = 120;
const MAX_GROWTH = 3;

interface Spark {
  readonly mesh: Mesh;
  readonly material: MeshBasicNodeMaterial;
  kind: SparkKind;
  /** Lit or waiting to be. */
  live: boolean;
  /** Seconds lived; negative while it waits for its turn. */
  age: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/**
 * The small feedback lights of one view (M5-02, ADR-0085): a fixed pool of low-poly beads
 * that are placed, grow or shrink, rise and fade. When the pool is full the oldest makes way.
 * Nothing is made per frame.
 */
export class SparkleView {
  readonly object = new Group();
  readonly #sparks: Spark[] = [];
  readonly #geometry = new IcosahedronGeometry(1, 0);
  readonly #state: SparkState = { radiusMm: 0, opacity: 0, riseMm: 0 };

  constructor(capacity: number) {
    this.object.name = 'Sparkles';
    for (let i = 0; i < capacity; i++) {
      const material = new MeshBasicNodeMaterial();
      material.transparent = true;
      material.depthWrite = false;
      material.depthTest = false;
      material.fog = false;
      const mesh = new Mesh(this.#geometry, material);
      mesh.visible = false;
      mesh.renderOrder = RENDER_ORDER;
      mesh.frustumCulled = false;
      this.object.add(mesh);
      this.#sparks.push({
        mesh,
        material,
        kind: 'drop',
        live: false,
        age: 0,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    }
  }

  /** How many are lit or waiting. */
  get active(): number {
    let count = 0;
    for (const spark of this.#sparks) if (spark.live) count++;
    return count;
  }

  /** A spark of `kind` at (x, y, z) mm, after `delayS`, drifting at (vx, vy, vz) mm/s. */
  spawn(
    kind: SparkKind,
    x: number,
    y: number,
    z: number,
    delayS = 0,
    drift?: readonly number[],
  ): void {
    const spark = this.#free();
    spark.kind = kind;
    spark.live = true;
    spark.age = -delayS;
    spark.x = x;
    spark.y = y;
    spark.z = z;
    spark.vx = drift?.[0] ?? 0;
    spark.vy = drift?.[1] ?? 0;
    spark.vz = drift?.[2] ?? 0;
    spark.material.color.setHex(SPARK_LOOKS[kind].color);
    spark.mesh.visible = false;
  }

  /**
   * `eye`: the camera's place (mm) in the frame this view's parent is in (no rotation or
   * scale between them); without it every spark keeps its own size.
   */
  update(dtSeconds: number, eye: ArrayLike<number> | null = null): void {
    for (const spark of this.#sparks) {
      if (!spark.live) continue;
      spark.age += dtSeconds;
      const look = SPARK_LOOKS[spark.kind];
      if (spark.age < 0) continue;
      if (spark.age >= look.lifeS) {
        spark.mesh.visible = false;
        spark.live = false;
        spark.age = 0;
        continue;
      }
      const state = sparkAt(look, spark.age / look.lifeS, this.#state);
      const { mesh, age } = spark;
      mesh.visible = true;
      mesh.position.set(
        spark.x + spark.vx * age,
        spark.y + spark.vy * age + state.riseMm,
        spark.z + spark.vz * age,
      );
      mesh.scale.setScalar(state.radiusMm * this.#growth(mesh.position, eye));
      spark.material.opacity = state.opacity;
    }
  }

  /** Puts every spark out (the player asked for calm). */
  clear(): void {
    for (const spark of this.#sparks) {
      spark.mesh.visible = false;
      spark.live = false;
      spark.age = 0;
    }
  }

  dispose(): void {
    this.#geometry.dispose();
    for (const spark of this.#sparks) spark.material.dispose();
  }

  #growth(at: { x: number; y: number; z: number }, eye: ArrayLike<number> | null): number {
    if (!eye) return 1;
    const origin = this.object.parent?.position;
    const dx = (eye[0] ?? 0) - (origin?.x ?? 0) - at.x;
    const dy = (eye[1] ?? 0) - (origin?.y ?? 0) - at.y;
    const dz = (eye[2] ?? 0) - (origin?.z ?? 0) - at.z;
    return Math.min(MAX_GROWTH, Math.max(1, Math.hypot(dx, dy, dz) / TRUE_SIZE_MM));
  }

  /** A spark not in use, or the one that has lived the longest. */
  #free(): Spark {
    let oldest = this.#sparks[0] as Spark;
    for (const spark of this.#sparks) {
      if (!spark.live) return spark;
      if (spark.age > oldest.age) oldest = spark;
    }
    return oldest;
  }
}
