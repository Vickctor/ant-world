import { attribute, fract, length, smoothstep, uniform, varying, vec3 } from 'three/tsl';
import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';

/** Each place is hit once in this long (s), and its ring shows for this share of it. */
const CYCLE_S = 1.9;
const SHOWN = 0.16;
/** How wide the ring grows (mm). */
const RADIUS_MM = 1.5;
const COLOUR = [0.72, 0.78, 0.82] as const;
const OPACITY = 0.5;

/**
 * The small rings of drops that hit the ground (MR-06): flat squares that lie on it, each with a
 * ring that grows and fades. Geometry attributes: `spot` (x, y, z in mm, phase 0–1) and `corner`
 * (−1 … 1 both ways).
 */
export class SplashMaterial extends MeshBasicNodeMaterial {
  readonly time = uniform(0);
  readonly strength = uniform(0);
  readonly light = uniform(1);

  constructor() {
    super();
    const spot = attribute('spot', 'vec4');
    const corner = attribute('corner', 'vec2');
    const age = fract(this.time.div(CYCLE_S).add(spot.w)).div(SHOWN);
    const size = age.min(1).sqrt().mul(RADIUS_MM);
    // Between two drops the square has no size: it costs nothing.
    const seen = age.lessThan(1).select(size, 0);
    this.positionNode = spot.xyz.add(vec3(corner.x, 0, corner.y).mul(seen)) as Node<'vec3'>;
    const far = length(varying(corner));
    const ring = smoothstep(0.55, 0.8, far).mul(smoothstep(1, 0.85, far));
    const fading = varying(age).clamp(0, 1).oneMinus();
    this.colorNode = vec3(...COLOUR).mul(this.light);
    this.opacityNode = ring.mul(fading).mul(this.strength).mul(OPACITY) as Node<'float'>;
    this.transparent = true;
    this.depthWrite = false;
  }
}
