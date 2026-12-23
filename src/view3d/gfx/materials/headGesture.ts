import { cos, cross, mix, select, sin, uniform, vec3 } from 'three/tsl';
import { type Node, Vector3 } from 'three/webgpu';

/** The bones a gesture moves (their index in the skeleton) and where they turn (rest pose, mm). */
export interface GestureRig {
  /** Left and right, one after the other: scapes, funiculi, mandibles. */
  readonly first: number;
  /** The left antenna's joint at the head, and the left jaw's; the right ones are their mirror. */
  readonly antenna: readonly [number, number, number];
  readonly jaw: readonly [number, number, number];
}

const JAWS_AT = 4;
const BONES = 6;

/**
 * The player's ant uses her antennae and jaws while her legs go on with their own clip (M9-08):
 * their vertices turn about their joints in the rest pose, before the clip's bones move them.
 */
export class HeadGesture {
  /** How far each antenna is down (radians): left, right; and how far each jaw is open. */
  readonly value = uniform(new Vector3());
  readonly #rig: GestureRig;

  constructor(rig: GestureRig) {
    this.#rig = rig;
  }

  /** `v`: a rest-pose point of bone `bone`; with `turnsOnly`, a direction. */
  apply(bone: Node<'float'>, v: Node<'vec3'>, turnsOnly: boolean): Node<'vec3'> {
    const { first, antenna, jaw } = this.#rig;
    const n = bone.sub(first).add(0.5).floor();
    const right = n.mod(2);
    const isJaw = n.greaterThan(JAWS_AT - 0.5);
    const side = select(right.greaterThan(0.5), -1, 1) as unknown as Node<'float'>;
    const joint = select(isJaw, vec3(...jaw), vec3(...antenna)) as Node<'vec3'>;
    const pivot = joint.mul(vec3(side, 1, 1));
    const down = mix(this.value.x, this.value.y, right);
    const opening = this.value.z.mul(side).mul(Math.sign(jaw[0]) || 1);
    const angle = select(isJaw, opening, down) as unknown as Node<'float'>;
    const axis = select(isJaw, vec3(0, 1, 0), vec3(1, 0, 0)) as Node<'vec3'>;
    const from = turnsOnly ? v : v.sub(pivot);
    const c = cos(angle);
    const turned = from
      .mul(c)
      .add(cross(axis, from).mul(sin(angle)))
      .add(axis.mul(axis.dot(from)).mul(c.oneMinus()));
    const moved = turnsOnly ? turned : turned.add(pivot);
    const mine = n.greaterThan(-0.5).and(n.lessThan(BONES - 0.5));
    return select(mine, moved, v) as Node<'vec3'>;
  }
}
