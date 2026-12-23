import {
  abs,
  attribute,
  cos,
  max,
  mix,
  normalGeometry,
  normalize,
  normalLocal,
  positionGeometry,
  positionLocal,
  sin,
  vec3,
} from 'three/tsl';
import { DoubleSide, MeshStandardNodeMaterial, type Node, type NodeBuilder } from 'three/webgpu';
import type { GroundVeil } from '../GardenVeil';

type Num = Node<'float'>;

/**
 * The forest's small animals (M7-04), all of a kind in one draw: the instance says where each is.
 * Geometry attributes: `position`, `normal`, `shade` (its colour, linear), `part` (x the wing it
 * is on, −1, 0 or 1; y how far the instance's tint shows; z how far a leg's point steps, mm, its
 * sign the leg's turn). Instance attributes: `iPlace` (x, y, z
 * in mm, yaw), `iPose` (size, the wings' angle up or the legs'
 * place in their step in rad) and `iTint` (linear).
 */
export class CritterMaterial extends MeshStandardNodeMaterial {
  readonly #position: Node<'vec3'>;
  readonly #normal: Node<'vec3'>;

  /** `veil`: the shade of the crowns they go through. */
  constructor(veil: GroundVeil | null, roughness: number) {
    super();
    const place = attribute('iPlace', 'vec4');
    const pose = attribute('iPose', 'vec2');
    const part = attribute('part', 'vec3');
    const wing = part.x as Num;
    const angle = pose.y.mul(abs(wing));
    // A wing turns about the body: out to its side and up.
    // A leg goes back on the ground and forward over it, every other one in turn.
    const step = part.z as Num;
    const p = positionGeometry.add(
      vec3(cos(pose.y).mul(step), max(sin(pose.y).mul(step).negate(), 0).mul(0.7), 0),
    );
    const side = p.z.mul(cos(angle));
    const up = p.y.add(p.z.mul(wing).mul(sin(angle)));
    const n = normalGeometry;
    const leaning = n.z.sub(wing.mul(sin(angle)));
    const [c, s] = [cos(place.w), sin(place.w)];
    this.#position = vec3(p.x.mul(c).sub(side.mul(s)), up, p.x.mul(s).add(side.mul(c)))
      .mul(pose.x)
      .add(place.xyz) as Node<'vec3'>;
    this.#normal = normalize(
      vec3(n.x.mul(c).sub(leaning.mul(s)), n.y, n.x.mul(s).add(leaning.mul(c))),
    ) as Node<'vec3'>;
    const tint = mix(vec3(1), attribute('iTint', 'vec3'), part.y);
    const colour = attribute('shade', 'vec3').mul(tint) as Node<'vec3'>;
    this.colorNode = veil ? veil.over(colour, place.x as Num, place.z as Num) : colour;
    this.roughness = roughness;
    this.metalness = 0;
    this.side = DoubleSide;
  }

  override setupPosition(_builder: NodeBuilder): Node<'vec3'> {
    positionLocal.assign(this.#position);
    normalLocal.assign(this.#normal);
    return positionLocal;
  }
}
