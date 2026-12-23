import {
  float,
  floor,
  fract,
  mix,
  mx_noise_float,
  sin,
  smoothstep,
  uniform,
  uv,
  vec3,
} from 'three/tsl';
import { BackSide, Color, MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import type { SeasonLook } from '../SeasonLook';

type Num = Node<'float'>;
type Vec3 = Node<'vec3'>;

/** The horizon's circle and height (mm). */
export interface HorizonSize {
  readonly roundMm: number;
  readonly heightMm: number;
}

/**
 * The rows of trees, the farthest first: a trunk about every `everyMm`, `wideMm` thick, and how
 * much of the mist lies before it (0 … 1).
 */
const ROWS = [
  { everyMm: 210, wideMm: 34, mist: 0.8 },
  { everyMm: 390, wideMm: 66, mist: 0.58 },
  { everyMm: 840, wideMm: 120, mist: 0.32 },
] as const;
const TRUNK = [0.075, 0.056, 0.038] as const;
/** The bushes and ferns at the trunks' feet, and the crowns that close the picture above. */
const THICKET = { colour: [0.075, 0.115, 0.032], fromMm: 70, waveMm: 190, mist: 0.45 } as const;
const CROWN = { colour: [0.06, 0.1, 0.025], fromMm: 1_350, waveMm: 520, mist: 0.55 } as const;
/** Up high the mist is this much brighter: a green light comes through the leaves. */
const MIST_HIGH = [1.12, 1.25, 1.02] as const;

/**
 * The forest beyond the forest (MR-05): rows of trunks fading into the mist, drawn by the shader
 * on the inside of a wide circle in place of the painted hedge. Unlit: `brightness` is the day's.
 */
export class HorizonMaterial extends MeshBasicNodeMaterial {
  readonly brightness = uniform(1);
  /** The scene's haze, into which the ground's fog turns as well. */
  readonly haze = uniform(new Color(0.37, 0.44, 0.32));

  constructor({ roundMm, heightMm }: HorizonSize, look: SeasonLook) {
    super();
    const height = uv().y.mul(heightMm) as Num;
    const lit = (rgb: Vec3) => rgb.mul(this.brightness) as Vec3;
    const high01 = smoothstep(0, heightMm, height);
    const mist = mix(vec3(1), vec3(...MIST_HIGH), high01).mul(this.haze) as unknown as Vec3;
    let colour = mist;
    ROWS.forEach(({ everyMm, wideMm, mist: before }, row) => {
      const count = Math.round(roundMm / everyMm);
      const trunk = mix(lit(vec3(...TRUNK) as Vec3), mist, before);
      colour = mix(colour, trunk, trunks(count, wideMm / everyMm, height, row)) as Vec3;
    });
    const low = height.sub(wavy(0.011, 3, THICKET.waveMm)).sub(THICKET.fromMm);
    const bushes = mix(lit(look.plants(vec3(...THICKET.colour) as Vec3)), mist, THICKET.mist);
    colour = mix(bushes, colour, smoothstep(-25, 25, low)) as Vec3;
    const high = height.sub(wavy(0.005, 9, CROWN.waveMm)).sub(CROWN.fromMm);
    const crowns = mix(lit(look.plants(vec3(...CROWN.colour) as Vec3)), mist, CROWN.mist);
    colour = mix(colour, crowns, smoothstep(-90, 160, high)) as Vec3;
    this.colorNode = colour;
    this.side = BackSide;
    // The mist is its own.
    this.fog = false;
  }
}

/** 1 on the trunks of a row of `count` round the circle, each `wide` of its place. */
function trunks(count: number, wide: number, height: Num, row: number): Num {
  const at = uv().x.mul(count);
  const own = floor(at);
  const [shift, girth, slant] = [1, 2, 3].map((salt) => hash(own, row * 7 + salt)) as [
    Num,
    Num,
    Num,
  ];
  const middle = shift.mul(0.5).add(0.25).add(slant.sub(0.5).mul(height).mul(0.00007));
  const half = girth
    .mul(0.6)
    .add(0.6)
    .mul(wide / 2)
    .mul(float(1.12).sub(height.mul(0.00015)));
  const away = fract(at).sub(middle).abs();
  // Some places stay empty: the trees stand in no file.
  const there = smoothstep(0.18, 0.2, hash(own, row * 7 + 4));
  return smoothstep(half.add(0.012), half.sub(0.012), away).mul(there) as Num;
}

/** A wave of the thicket's edge round the circle (mm): no seam, for it follows the place in 3D. */
function wavy(perMm: number, seed: number, heightMm: number): Num {
  const round = uv().x.mul(Math.PI * 2);
  const place = vec3(sin(round), sin(round.add(Math.PI / 2)), seed);
  const coarse = mx_noise_float(place.mul(vec3(6_000 * perMm, 6_000 * perMm, 1)));
  const fine = mx_noise_float(place.mul(vec3(30_000 * perMm, 30_000 * perMm, 1)));
  return coarse.mul(0.6).add(fine.mul(0.3)).add(0.4).mul(heightMm) as Num;
}

function hash(of: Num, salt: number): Num {
  return fract(sin(of.mul(12.9898).add(salt * 78.233)).mul(43758.5453)) as Num;
}
