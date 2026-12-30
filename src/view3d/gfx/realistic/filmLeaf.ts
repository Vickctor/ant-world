import {
  abs,
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  mix,
  mx_noise_float,
  normalize,
  positionView,
  positionWorld,
  sign,
  smoothstep,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';

type Num = Node<'float'>;
type Vec2 = Node<'vec2'>;
type Vec3 = Node<'vec3'>;

/** What the film look knows of a point on a plant. */
export interface FilmLeaf {
  /** The atlas there: tone, outline, light through. */
  readonly atlas: Node<'vec4'>;
  /** 1 on a leaf, 0 on a plain face. */
  readonly card: Num;
  /** What the cell is made of (`surfaceTable`): roughness, grain, light through, plant. */
  readonly skin: Node<'vec4'>;
  /** Where the point is on the atlas. */
  readonly place: Vec2;
}

/** The relief of a leaf between its veins, as a share of the atlas's side. */
const RELIEF = 0.011;
/** Farther than this (mm) the relief is finer than a pixel. */
const RELIEF_FROM_MM = 350;
const RELIEF_TO_MM = 1_100;

/** 1 on a vein: little light shines through it. */
function veinOf(atlas: Node<'vec4'>): Num {
  return smoothstep(0.72, 0.35, atlas.b) as Num;
}

/**
 * The palette's flat colours made natural: deeper and less even. A living leaf is yellower or
 * bluer from plant to plant, with pale veins; a dry one browns in patches, its veins dark.
 */
export function filmLeafColour(flat: Vec3, { atlas, card, skin }: FilmLeaf): Vec3 {
  const wide = mx_noise_float(positionWorld.mul(0.035));
  const spots = mx_noise_float(positionWorld.mul(0.45));
  const light = flat.dot(vec3(0.2126, 0.7152, 0.0722)) as Num;
  const deep = mix(vec3(light), flat, float(0.84).add(wide.mul(0.12))).mul(
    wide.mul(0.35).add(0.62),
  );
  const vein = veinOf(atlas);
  // Needles are a plant in part; petals are none, but let more light through than a dry leaf.
  const plant = smoothstep(0, 0.3, skin.a);
  const petal = smoothstep(0.6, 0.8, skin.b).mul(plant.oneMinus());
  const hue = mix(vec3(0.78, 0.98, 0.92), vec3(1.2, 1.02, 0.62), smoothstep(-0.5, 0.5, wide));
  const alive = mix(deep.mul(hue), deep.mul(vec3(1.7, 1.55, 1.5)), vein.mul(0.6));
  const browned = smoothstep(-0.35, 0.55, spots.mul(0.6).add(wide));
  const dead = mix(
    deep.mul(vec3(0.78, 0.66, 0.6)),
    vec3(light).mul(vec3(0.62, 0.36, 0.19)),
    browned,
  ).mul(vein.mul(-0.4).add(1));
  const spotted = mix(
    alive,
    vec3(0.13, 0.075, 0.03),
    smoothstep(0.38, 0.7, spots.add(wide.mul(0.35))).mul(0.6),
  );
  const tone = atlas.r.mul(2).pow(1.6);
  return mix(deep, mix(mix(dead, spotted, plant), flat.mul(0.85), petal).mul(tone), card) as Vec3;
}

/** `normal` (view space) bent by the leaf's relief: it bulges between its veins. */
export function filmLeafNormal(normal: Vec3, { atlas, card, place }: FilmLeaf): Vec3 {
  const height = atlas.r.mul(0.4).add(atlas.b.mul(0.6)).mul(card);
  const [px, py] = [dFdx(positionView), dFdy(positionView)];
  const [ux, uy] = [dFdx(place), dFdy(place)];
  // How many mm the whole atlas would take up here.
  const side = cross(px, py)
    .length()
    .div(abs(ux.x.mul(uy.y).sub(ux.y.mul(uy.x))).max(1e-9))
    .sqrt()
    .min(2_000);
  const near = smoothstep(RELIEF_TO_MM, RELIEF_FROM_MM, positionView.z.negate());
  const strength = side.mul(RELIEF).mul(near);
  const [r1, r2] = [cross(py, normal), cross(normal, px)];
  const det = dot(px, r1);
  const bend = r1
    .mul(dFdx(height))
    .add(r2.mul(dFdy(height)))
    .mul(strength)
    .mul(sign(det));
  return normalize(normal.mul(abs(det).max(1e-9)).sub(bend)) as Vec3;
}
