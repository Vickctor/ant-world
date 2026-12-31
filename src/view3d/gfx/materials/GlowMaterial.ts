import {
  attribute,
  cameraPosition,
  cross,
  length,
  normalize,
  smoothstep,
  varying,
  vec3,
} from 'three/tsl';
import { AdditiveBlending, MeshBasicNodeMaterial, type Node } from 'three/webgpu';

/** The light's colour (linear) and its heart's, and how far the heart reaches (a share). */
const HALO = [0.5, 0.95, 0.16] as const;
const HEART = [1.4, 1.6, 0.7] as const;
const HEART_SHARE = 0.16;

/**
 * Small lights in the dark (MV-03, fireflies): soft discs turned to the camera. Attributes:
 * `corner` (−1 … 1 both ways), and by instance `iGlow` (x, y, z in mm, how bright 0 … 1) and
 * `iSize` (its half breadth, mm).
 */
export class GlowMaterial extends MeshBasicNodeMaterial {
  constructor() {
    super();
    const glow = attribute('iGlow', 'vec4');
    const corner = attribute('corner', 'vec2');
    const size = attribute('iSize', 'float');
    const sight = normalize(cameraPosition.sub(glow.xyz));
    const right = normalize(cross(vec3(0, 1, 0), sight));
    const up = cross(sight, right);
    this.positionNode = glow.xyz
      .add(right.mul(corner.x.mul(size)))
      .add(up.mul(corner.y.mul(size))) as Node<'vec3'>;
    const out = length(varying(corner));
    const halo = smoothstep(1, 0, out).pow(2.4).mul(0.42);
    const heart = smoothstep(HEART_SHARE, HEART_SHARE * 0.3, out);
    this.colorNode = vec3(...HALO)
      .mul(halo)
      .add(vec3(...HEART).mul(heart));
    this.opacityNode = varying(glow.w) as Node<'float'>;
    this.transparent = true;
    this.depthWrite = false;
    this.blending = AdditiveBlending;
  }
}
