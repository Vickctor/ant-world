import {
  cameraPosition,
  clamp,
  length,
  max,
  mix,
  modelWorldMatrix,
  mx_noise_float,
  normalize,
  positionLocal,
  positionWorld,
  smoothstep,
  sqrt,
  transformNormalToView,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import type { GroundVeil } from '../GardenVeil';

/** Loose dry sand, and the grains that show darker in it (linear). */
const SAND = [0.33, 0.22, 0.12] as const;
const GRAIN = [0.18, 0.11, 0.06] as const;
/** The thrown-up sand reaches this many radii from the middle. */
export const PIT_SKIRT = 1.5;
/** The light that still reaches its bottom. */
const DIM = 0.5;

type Num = Node<'float'>;
type Vec3 = Node<'vec3'>;

/**
 * An antlion's pit (MV-04, ADR-0175) on a flat disc that lies on the ground: the ground cannot be
 * lowered, so each point works out where its line of sight meets the funnel below, and is
 * coloured and lit as the sand there. Round it the thrown-up sand thins out into the soil.
 */
export class PitMaterial extends MeshStandardNodeMaterial {
  /** The funnel's radius and depth (mm), as far as it is dug. */
  readonly radius = uniform(1);
  readonly depth = uniform(1);

  /** `veil`: what pales and shades the ground there. */
  constructor(veil: GroundVeil) {
    super();
    const own = positionLocal;
    const eye = cameraPosition.sub(modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz);
    const line = normalize(own.sub(eye)) as Vec3;
    const at = vec2(own.x, own.z).div(this.radius);
    const out = length(at) as Num;
    const slope = this.depth.div(this.radius) as Num;
    const met = meeting(at, line, slope, out);
    const inside = smoothstep(1.02, 0.98, out) as Num;
    const far = max(length(met), 0.001) as Num;

    const wall = normalize(
      vec3(met.x.negate().div(far).mul(slope), 1, met.y.negate().div(far).mul(slope)),
    ) as Vec3;
    // Outside it falls off gently from the rim.
    const heap = smoothstep(PIT_SKIRT, 1, out).mul(0.35);
    const rim = normalize(vec3(at.x.mul(heap), 1, at.y.mul(heap))) as Vec3;
    const place = met.mul(this.radius);
    const rough = mx_noise_float(vec3(place.x, far.mul(3), place.y).mul(1.7)) as Num;
    const bent = mix(rim, wall, inside).add(vec3(rough.mul(0.16), 0, rough.mul(-0.12)));
    this.normalNode = transformNormalToView(normalize(bent) as Vec3) as Vec3;

    const grains = smoothstep(0.15, 0.6, mx_noise_float(vec3(place, 3).mul(3.1))) as Num;
    const sand = mix(vec3(...SAND), vec3(...GRAIN), grains.mul(0.6));
    const deep = mix(1, mix(DIM, 1, far), inside);
    const colour = sand.mul(deep).mul(rough.mul(0.12).add(1)) as Vec3;
    this.colorNode = veil.over(colour, positionWorld.x as Num, positionWorld.z as Num);
    const ragged = out.add(rough.mul(0.12));
    this.opacityNode = smoothstep(PIT_SKIRT - 0.06, 1.04, ragged) as Num;
    this.roughness = 1;
    this.metalness = 0;
    this.transparent = true;
    this.depthWrite = false;
  }
}

/**
 * Where the line of sight that enters the pit at `at` (in radii) along `line` meets the funnel
 * y = −slope·(1 − r): the far wall's root of the cone's equation. Outside the pit: `at` itself.
 */
function meeting(at: Node<'vec2'>, line: Vec3, slope: Num, out: Num): Node<'vec2'> {
  const steep = slope.mul(slope);
  const across = vec2(line.x, line.z);
  const a = line.y.mul(line.y).sub(steep.mul(across.dot(across)));
  const b = line.y
    .mul(slope)
    .sub(steep.mul(at.dot(across)))
    .mul(2);
  const c = steep.mul(max(out.mul(out).oneMinus(), 0));
  const root = sqrt(max(b.mul(b).sub(a.mul(c).mul(4)), 0));
  const along = clamp(c.mul(2).div(max(root.sub(b), 0.0001)), 0, 4);
  return at.add(across.mul(along)) as Node<'vec2'>;
}
