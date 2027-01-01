import type { CrowdPoseSink, RegionCrowd } from '../crowd/RegionCrowd';
import { drawn, slotPattern } from '../garden/signPattern';
import { SQUAD_COLORS, squadColor } from '../garden/squadColors';
import {
  DoubleSide,
  DynamicDrawUsage,
  Group,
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
 * A small ring under each ant of the player's squads, in the squad's colour and in as many arcs
 * as its slot (MS-05b, ADR-0064, M11-03), so they are told from the others. One draw call for
 * each squad there is; follows the crowd drawn in this frame. Allocates nothing per frame.
 */
export class SquadRings implements CrowdPoseSink {
  readonly object = new Group();
  /** By slot − 1. */
  readonly #rings: readonly InstancedMesh[];
  readonly #capacity: number;
  readonly #matrix = new Matrix4();
  readonly #at = new Vector3();
  readonly #size = new Vector3();
  #shown: SquadMembersShown = { slotOf: new Map(), selected: null };

  constructor(capacity: number) {
    this.#capacity = capacity;
    this.object.name = 'SquadRings';
    this.#rings = SQUAD_COLORS.map((_, k) => ringOf(k + 1, capacity));
    this.object.add(...this.#rings);
    this.object.visible = false;
  }

  sync(shown: SquadMembersShown): void {
    this.#shown = shown;
  }

  /** Once per frame, after `crowds` (those in sight) are written. */
  update(crowds: readonly RegionCrowd[]): void {
    for (const ring of this.#rings) ring.count = 0;
    const { slotOf } = this.#shown;
    if (slotOf.size > 0) for (const crowd of crowds) crowd.posesOf(slotOf, this);
    this.object.visible = slotOf.size > 0;
    for (const ring of this.#rings) {
      ring.visible = ring.count > 0;
      if (ring.visible) ring.instanceMatrix.needsUpdate = true;
    }
  }

  pose(slot: number, position: Vector3, quaternion: Quaternion, scale: number): void {
    const ring = this.#rings[(slot - 1) % this.#rings.length];
    if (!ring || ring.count >= this.#capacity) return;
    const size = slot === this.#shown.selected ? scale * SELECTED_SCALE : scale;
    this.#at.copy(position);
    this.#matrix.compose(this.#at, quaternion, this.#size.setScalar(size));
    ring.setMatrixAt(ring.count, this.#matrix);
    ring.count++;
  }

  dispose(): void {
    for (const ring of this.#rings) {
      ring.geometry.dispose();
      (ring.material as MeshBasicNodeMaterial).dispose();
      ring.dispose();
    }
  }
}

function ringOf(slot: number, capacity: number): InstancedMesh {
  const material = new MeshBasicNodeMaterial();
  material.color = squadColor(slot);
  material.transparent = true;
  material.opacity = OPACITY;
  material.depthTest = false;
  material.depthWrite = false;
  material.side = DoubleSide;
  material.fog = false;
  const ring = new InstancedMesh(arcs(slot), material, capacity);
  ring.renderOrder = 9;
  ring.frustumCulled = false;
  ring.instanceMatrix.setUsage(DynamicDrawUsage);
  ring.count = 0;
  ring.visible = false;
  return ring;
}

/** A flat ring in `slot` arcs: a whole one without the pieces between them. */
function arcs(slot: number): RingGeometry {
  const ring = new RingGeometry(INNER_MM, OUTER_MM, SEGMENTS);
  const all = Array.from(ring.getIndex()?.array ?? []);
  const pattern = slotPattern(slot);
  ring.setIndex(all.filter((_, k) => drawn(pattern, Math.floor(k / 6), SEGMENTS)));
  ring.rotateX(-Math.PI / 2);
  ring.translate(0, LIFT_MM, 0);
  return ring;
}
