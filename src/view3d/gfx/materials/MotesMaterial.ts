import {
  attribute,
  cameraPosition,
  cross,
  fract,
  length,
  normalize,
  positionView,
  sin,
  smoothstep,
  uniform,
  varying,
  vec3,
} from 'three/tsl';
import { AdditiveBlending, MeshBasicNodeMaterial, type Node, Vector3 } from 'three/webgpu';

/** The box of air round the place looked at the motes drift in (mm). */
const BOX = [620, 260, 620] as const;
const SIZE_MM = 0.75;
/** How they drift (mm/s), and how far they sway. */
const DRIFT = [5, -2.2, 3.4] as const;
const SWAY_MM = 9;
const COLOUR = [1, 0.86, 0.6] as const;
const OPACITY = 0.7;
/** Nearer to the camera than this (mm) they are left out. */
const CLEAR_MM = 60;

/**
 * Dust in the sunbeams (M7-04): small squares turned to the camera, soft at their edges, that
 * drift in a box round the place looked at and wrap round at its sides; only those the sun
 * reaches are seen. Geometry attributes: `mote` (its place in the box, 0 … 1 each, and its own
 * number) and `corner` (−1 … 1 both ways).
 */
export class MotesMaterial extends MeshBasicNodeMaterial {
  readonly time = uniform(0);
  /** 0 … 1: how strong the sun is. */
  readonly strength = uniform(0);
  readonly middle = uniform(new Vector3());

  /** `light`: how much of the sun comes through the crowns at (x, z), 0 … 1. */
  constructor(light: (x: Node<'float'>, z: Node<'float'>) => Node<'float'>) {
    super();
    const mote = attribute('mote', 'vec4');
    const corner = attribute('corner', 'vec2');
    const box = vec3(...BOX);
    const corner0 = this.middle.sub(vec3(BOX[0] / 2, 6, BOX[2] / 2));
    const drifted = mote.xyz.mul(box).add(vec3(...DRIFT).mul(this.time));
    const at = fract(drifted.sub(corner0).div(box)).mul(box).add(corner0);
    const phase = mote.w.mul(40);
    const sway = vec3(
      sin(this.time.mul(0.5).add(phase)),
      sin(this.time.mul(0.37).add(phase.mul(1.7))),
      sin(this.time.mul(0.43).add(phase.mul(2.3))),
    ).mul(SWAY_MM);
    const spot = at.add(sway) as Node<'vec3'>;
    const sight = normalize(cameraPosition.sub(spot));
    const right = normalize(cross(vec3(0, 1, 0), sight));
    const up = cross(sight, right);
    const size = mote.w.mul(0.7).add(0.5).mul(SIZE_MM);
    this.positionNode = spot
      .add(right.mul(corner.x.mul(size)))
      .add(up.mul(corner.y.mul(size))) as Node<'vec3'>;
    // Out at the box's sides they fade, so none is seen to jump across.
    const out = length(at.xz.sub(this.middle.xz)).div(BOX[0] / 2);
    const inside = varying(smoothstep(1, 0.7, out));
    const lit = smoothstep(
      0.7,
      0.97,
      light(varying(spot.x) as Node<'float'>, varying(spot.z) as Node<'float'>),
    );
    const soft = smoothstep(1, 0.15, length(varying(corner)));
    const away = smoothstep(CLEAR_MM, CLEAR_MM * 2.5, positionView.z.negate());
    this.colorNode = vec3(...COLOUR);
    this.opacityNode = soft
      .mul(lit)
      .mul(inside)
      .mul(away)
      .mul(this.strength)
      .mul(OPACITY) as Node<'float'>;
    this.transparent = true;
    this.depthWrite = false;
    this.blending = AdditiveBlending;
  }
}
