import {
  Color,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  type Quaternion,
  RingGeometry,
  type Vector3,
} from '../gfx/three';

/** The ring around the picked ant at scale 1 (mm): a 6 mm worker fits inside. */
const INNER_MM = 3.6;
const OUTER_MM = 4.6;
const SEGMENTS = 40;
/** Lifted off the ground along the ant's up, so it never sinks into the soil. */
const LIFT_MM = 0.25;
const COLOR = new Color(1, 0.8, 0.22);
const OPACITY = 0.85;
/** How a ring looks: its colour and its radii at scale 1 (mm). */
export interface RingLook {
  readonly color: Color;
  readonly innerMm: number;
  readonly outerMm: number;
}
const PICKED: RingLook = { color: COLOR, innerMm: INNER_MM, outerMm: OUTER_MM };
/** The spider's (M8-27): the danger mark's red, outside the golden one when it is picked too. */
export const DANGER_RING: RingLook = {
  color: new Color(0xd9301a),
  innerMm: 6.6,
  outerMm: 7.6,
};
const PULSE = 0.15;
const PULSE_PER_S = 2.4;

/**
 * The picked ant's ring (M1-03): a flat golden ring under it, turned with its body, so it
 * shows on the floor, a wall or the ceiling alike. Drawn over everything, so it stays
 * visible among the grass; it pulses gently.
 */
export class SelectionHighlight {
  readonly object: Mesh;
  readonly #material = new MeshBasicNodeMaterial();
  readonly #geometry: RingGeometry;
  #seconds = 0;

  constructor({ color, innerMm, outerMm }: RingLook = PICKED) {
    this.#geometry = new RingGeometry(innerMm, outerMm, SEGMENTS);
    // The ring lies in the ant's ground plane: its normal is the ant's up (+y).
    this.#geometry.rotateX(-Math.PI / 2);
    this.#material.color = color;
    this.#material.transparent = true;
    this.#material.opacity = OPACITY;
    this.#material.depthTest = false;
    this.#material.depthWrite = false;
    this.#material.side = DoubleSide;
    this.#material.fog = false;
    this.object = new Mesh(this.#geometry, this.#material);
    this.object.name = 'SelectionHighlight';
    this.object.renderOrder = 10;
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  /** Puts the ring under an ant drawn at `position`, turned by `quaternion`, at `scale`. */
  show(position: Vector3, quaternion: Quaternion, scale: number, dtSeconds: number): void {
    const ring = this.object;
    ring.visible = true;
    ring.quaternion.copy(quaternion);
    ring.position
      .set(0, LIFT_MM * scale, 0)
      .applyQuaternion(quaternion)
      .add(position);
    ring.scale.setScalar(scale);
    this.#seconds += dtSeconds;
    this.#material.opacity = OPACITY - PULSE + PULSE * Math.sin(this.#seconds * PULSE_PER_S);
  }

  hide(): void {
    this.object.visible = false;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}
