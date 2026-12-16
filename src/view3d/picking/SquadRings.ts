import type { CrowdPoseSink, RegionCrowd } from '../crowd/RegionCrowd';
import { squadColor } from '../garden/squadColors';
import {
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  type Quaternion,
  RingGeometry,
  Vector3,
} from '../gfx/three';

/** A member's ring at scale 1 (mm): inside the picked ant's, so both show. */
const INNER_MM = 2.7;
const OUTER_MM = 3.4;
const SEGMENTS = 20;
const LIFT_MM = 0.2;
const OPACITY = 0.8;
/** The selected squad's rings are this much bigger. */
const SELECTED_SCALE = 1.5;

/** Who is in the squads (MS-05b): the ants' ids with their squad's slot. */
export interface SquadMembersShown {
  readonly slotOf: ReadonlyMap<number, number>;
  readonly selected: number | null;
}

/**
 * A small ring under each ant of the player's squads, in the squad's colour (MS-05b, ADR-0064),
 * so they are told from the others. One draw call; follows the crowd drawn in this frame.
 * Allocates nothing per frame.
 */
export class SquadRings implements CrowdPoseSink {
  readonly object: InstancedMesh;
  readonly #material = new MeshBasicNodeMaterial();
  readonly #geometry = new RingGeometry(INNER_MM, OUTER_MM, SEGMENTS);
  readonly #capacity: number;
  readonly #matrix = new Matrix4();
  readonly #at = new Vector3();
  readonly #size = new Vector3();
  #shown: SquadMembersShown = { slotOf: new Map(), selected: null };
  #count = 0;

  constructor(capacity: number) {
    this.#capacity = capacity;
    this.#geometry.rotateX(-Math.PI / 2);
    this.#geometry.translate(0, LIFT_MM, 0);
    this.#material.transparent = true;
    this.#material.opacity = OPACITY;
    this.#material.depthTest = false;
    this.#material.depthWrite = false;
    this.#material.side = DoubleSide;
    this.#material.fog = false;
    this.object = new InstancedMesh(this.#geometry, this.#material, capacity);
    this.object.name = 'SquadRings';
    this.object.renderOrder = 9;
    this.object.frustumCulled = false;
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    // The colours' buffer is made before the material is compiled.
    for (let n = 0; n < capacity; n++) this.object.setColorAt(n, squadColor(1));
    this.object.count = 0;
    this.object.visible = false;
  }

  sync(shown: SquadMembersShown): void {
    this.#shown = shown;
  }

  /** Once per frame, after `crowds` (those in sight) are written. */
  update(crowds: readonly RegionCrowd[]): void {
    this.#count = 0;
    const { slotOf } = this.#shown;
    if (slotOf.size > 0) for (const crowd of crowds) crowd.posesOf(slotOf, this);
    const { object } = this;
    object.visible = this.#count > 0;
    object.count = this.#count;
    if (this.#count === 0) return;
    object.instanceMatrix.needsUpdate = true;
    if (object.instanceColor) object.instanceColor.needsUpdate = true;
  }

  pose(slot: number, position: Vector3, quaternion: Quaternion, scale: number): void {
    if (this.#count >= this.#capacity) return;
    const size = slot === this.#shown.selected ? scale * SELECTED_SCALE : scale;
    this.#at.copy(position);
    this.#matrix.compose(this.#at, quaternion, this.#size.setScalar(size));
    this.object.setMatrixAt(this.#count, this.#matrix);
    this.object.setColorAt(this.#count, squadColor(slot));
    this.#count++;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#material.dispose();
    this.object.dispose();
  }
}
