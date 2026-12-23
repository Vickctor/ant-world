import {
  attribute,
  cameraPosition,
  cross,
  float,
  fract,
  length,
  normalize,
  positionGeometry,
  positionView,
  sin,
  smoothstep,
  uniform,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';

/** A wisp rises this high (mm) in its life, sways this far, and lives this long (s). */
const RISE_MM = 13;
const SWAY_MM = 2.6;
const LIFE_S = 5.5;
/** Half its width (mm) as it leaves, and what it gains. */
const SIZE_MM = [1.6, 5.2] as const;
const OPACITY = 0.34;
/** Nearer than this (mm) a wisp thins out, so none fills the picture. */
const CLEAR_MM = [6, 26] as const;
/** The picture behind the smells: how dark, and its colour. */
const DIM = { opacity: 0.66, colour: [0.035, 0.05, 0.075] } as const;

/**
 * The smells the player's ant follows (M9-04): soft wisps that rise from each thing and drift
 * apart, seen through the grass and the soil. Geometry attributes: `source` (x, y, z, how
 * strong), `tint`, `wisp` (its own number, 0 … 1) and `corner` (−1 … 1 both ways).
 */
export class SmellMaterial extends MeshBasicNodeMaterial {
  readonly time = uniform(0);
  /** 0 … 1: how far the nose has opened. */
  readonly strength = uniform(0);

  constructor() {
    super();
    const source = attribute('source', 'vec4');
    const corner = attribute('corner', 'vec2');
    const own = attribute('wisp', 'float');
    const age = fract(this.time.div(LIFE_S).add(own));
    const phase = own.mul(37);
    const sway = vec3(
      sin(age.mul(5).add(phase)),
      age.mul(RISE_MM / SWAY_MM),
      sin(age.mul(4.1).add(phase.mul(1.7))),
    ).mul(SWAY_MM);
    const spot = source.xyz.add(sway) as Node<'vec3'>;
    const sight = normalize(cameraPosition.sub(spot));
    const right = normalize(cross(vec3(0, 1, 0), sight));
    const size = age.mul(SIZE_MM[1]).add(SIZE_MM[0]);
    this.positionNode = spot
      .add(right.mul(corner.x.mul(size)))
      .add(cross(sight, right).mul(corner.y.mul(size))) as Node<'vec3'>;
    const at = varying(corner);
    const soft = smoothstep(1, 0, length(at));
    const life = varying(sin(age.mul(Math.PI)));
    const clear = smoothstep(CLEAR_MM[0], CLEAR_MM[1], positionView.z.negate());
    this.colorNode = varying(attribute('tint', 'vec3')) as Node<'vec3'>;
    this.opacityNode = soft
      .mul(soft)
      .mul(life)
      .mul(clear)
      .mul(varying(source.w).mul(0.75).add(0.25))
      .mul(this.strength)
      .mul(OPACITY) as Node<'float'>;
    overAll(this);
  }
}

/** Dims the whole picture while she smells, a little lighter in the middle. */
export class DimMaterial extends MeshBasicNodeMaterial {
  readonly strength = uniform(0);
  /** How much of the dimming: the nest is dark already. */
  readonly share = uniform(1);

  constructor() {
    super();
    this.vertexNode = vec4(positionGeometry.xy, 0.5, 1);
    this.colorNode = vec3(...DIM.colour);
    const out = length(uv().sub(0.5)).mul(0.5);
    this.opacityNode = float(DIM.opacity)
      .add(out)
      .min(0.92)
      .mul(this.strength)
      .mul(this.share) as Node<'float'>;
    overAll(this);
  }
}

function overAll(material: MeshBasicNodeMaterial): void {
  material.transparent = true;
  material.depthTest = false;
  material.depthWrite = false;
  material.fog = false;
}
