import {
  dot,
  float,
  floor,
  fract,
  mix,
  mx_noise_float,
  normalize,
  positionLocal,
  pow,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { BackSide, Color, MeshBasicNodeMaterial, type Node, Vector3 } from 'three/webgpu';
import type { SeasonLook } from '../SeasonLook';

type Num = Node<'float'>;
type Vec3 = Node<'vec3'>;

/** The rows of trunks, the farther first: how many round, how wide, and the mist before them. */
const ROWS = [
  { round: 74, wide: 0.2, mist: 0.72 },
  { round: 31, wide: 0.24, mist: 0.42 },
] as const;
const TRUNK = [0.085, 0.062, 0.04] as const;
const SHADE_LEAVES = [0.05, 0.1, 0.018] as const;
const SUN_LEAVES = [0.36, 0.5, 0.09] as const;
const SKY = [0.8, 0.9, 0.86] as const;
/** Up to this height (the direction's y) the thicket hides the trunks' feet. */
const THICKET = 0.1;
/** The crowns close over the trunks between these heights. */
const CROWN = { from: 0.16, to: 0.5 } as const;

/**
 * The wood round an ant (M9-01b, ADR-0125): what her eye sees over the grass, on the inside of a
 * ball that goes with the camera. Soft, as a macro lens draws what is far: trunks in the mist,
 * leaves in the shade and in the sun, gaps of sky between them. Unlit, `brightness` is the day's.
 */
export class BackdropMaterial extends MeshBasicNodeMaterial {
  readonly brightness = uniform(1);
  readonly haze = uniform(new Color(0.37, 0.44, 0.32));
  /** Towards the sun. */
  readonly sun = uniform(new Vector3(0.3, 0.8, 0.5));

  constructor(look: SeasonLook) {
    super();
    const way = normalize(positionLocal) as Vec3;
    const lit = (rgb: readonly [number, number, number]) =>
      vec3(...rgb).mul(this.brightness) as Vec3;
    const leaves = (rgb: readonly [number, number, number]) =>
      look.plants(vec3(...rgb) as Vec3).mul(this.brightness) as Vec3;
    const up = way.y.max(0) as Num;
    const mist = (this.haze as unknown as Vec3).mul(up.mul(0.5).add(1)) as Vec3;
    const wide = mx_noise_float(way.mul(3.1)).mul(0.5).add(0.5) as Num;
    const mid = mx_noise_float(way.mul(9.7)).mul(0.5).add(0.5) as Num;
    const fine = mx_noise_float(way.mul(27)).mul(0.5).add(0.5) as Num;

    let colour = mist;
    for (const [row, { round, wide: girth, mist: before }] of ROWS.entries()) {
      const trunk = mix(lit(TRUNK), mist, before);
      colour = mix(colour, trunk, trunks(way, round, girth, row)) as Vec3;
    }
    const glow = pow(dot(way, this.sun).max(0), 6) as Num;
    const sunny = smoothstep(0.42, 0.68, mid.mul(0.6).add(fine.mul(0.4)).add(glow.mul(0.18)));
    const crown = mix(mix(leaves(SHADE_LEAVES), leaves(SUN_LEAVES), sunny), mist, 0.22) as Vec3;
    const closed = smoothstep(CROWN.from, CROWN.to, up.add(wide.sub(0.5).mul(0.42)));
    colour = mix(colour, crown, closed.mul(0.94)) as Vec3;
    const gap = smoothstep(0.6, 0.72, fine.mul(0.5).add(wide.mul(0.5)).add(up.mul(0.12)));
    colour = mix(colour, lit(SKY), gap.mul(closed)) as Vec3;
    const bushes = mix(leaves(SHADE_LEAVES), leaves(SUN_LEAVES), sunny.mul(0.45));
    const low = smoothstep(THICKET, 0.0, up.sub(wide.sub(0.4).mul(0.22)));
    colour = mix(colour, mix(bushes, mist, 0.45), low) as Vec3;
    const sunlight = vec3(1, 0.86, 0.55).mul(glow.mul(0.35).mul(this.brightness));
    this.colorNode = colour.add(sunlight) as Vec3;
    this.side = BackSide;
    this.fog = false;
    this.depthWrite = false;
  }
}

/** 1 on the trunks of a row of `round` in the circle, each about `wide` of its place. */
function trunks(way: Vec3, round: number, wide: number, row: number): Num {
  const at = way.z
    .atan(way.x)
    .div(Math.PI * 2)
    .add(0.5)
    .mul(round);
  const own = floor(at);
  const hash = (salt: number) =>
    fract(sin(own.mul(12.9898).add((row * 7 + salt) * 78.233)).mul(43758.5453)) as Num;
  const middle = hash(1).mul(0.4).add(0.3).add(hash(2).sub(0.5).mul(way.y).mul(0.5));
  const half = hash(3)
    .mul(0.7)
    .add(0.5)
    .mul(wide / 2)
    .mul(float(1.1).sub(way.y.mul(0.6)));
  const away = fract(at).sub(middle).abs();
  const there = smoothstep(0.25, 0.27, hash(4));
  const edge = vec2(half.add(0.05), half.sub(0.05));
  return smoothstep(edge.x, edge.y, away).mul(there) as Num;
}
