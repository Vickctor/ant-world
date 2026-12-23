import {
  dot,
  float,
  fract,
  length,
  mix,
  mx_noise_float,
  normalize,
  normalView,
  normalWorldGeometry,
  positionViewDirection,
  positionWorld,
  sin,
  smoothstep,
  transformNormalToView,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu';

/** Water darkens what is under it: this colour, this opaque seen from above, and along it. */
const DEPTH_COLOUR = [0.04, 0.062, 0.068] as const;
const OPACITY = { above: 0.62, along: 0.96 } as const;
/** Shinier than water is (1.33): it must be found at a glance. */
const MIRROR_IOR = 2;
/** The breeze's small waves (per mm, and their slope). */
const WAVES = { perMm: 0.45, slope: 0.035 } as const;
/** Rain rings: a drop falls in each square this wide (mm), this often (per s). */
const RINGS = { cellMm: 2.6, perS: 1.6, slope: 0.5 } as const;

/**
 * Clear water (MR-06): the rain's drops and puddles. It is as good as a mirror of the sky seen
 * along its surface, and lets the ground through, a little darker, from above. While it rains,
 * rings run over whatever lies level.
 */
export class WaterMaterial extends MeshPhysicalNodeMaterial {
  /** Seconds; the waves and the rings. */
  readonly time = uniform(0);
  /** 0 … 1: how hard it rains. */
  readonly rain = uniform(0);

  constructor() {
    super();
    this.name = 'water';
    const level = smoothstep(0.85, 0.98, normalWorldGeometry.y);
    const drift = vec3(positionWorld.x, this.time.mul(0.9), positionWorld.z).mul(WAVES.perMm);
    const waves = vec2(mx_noise_float(drift), mx_noise_float(drift.add(31))).mul(WAVES.slope);
    const slope = waves.add(this.#rings().mul(this.rain)).mul(level);
    const bent = normalize(normalWorldGeometry.add(vec3(slope.x, 0, slope.y)));
    this.normalNode = transformNormalToView(bent as Node<'vec3'>);
    this.colorNode = vec3(...DEPTH_COLOUR);
    this.roughness = 0.04;
    this.metalness = 0;
    this.ior = MIRROR_IOR;
    const grazing = dot(normalView, positionViewDirection).clamp(0, 1).oneMinus().pow(3);
    this.opacityNode = mix(float(OPACITY.above), float(OPACITY.along), grazing);
    this.transparent = true;
    this.depthWrite = false;
  }

  /** The slope of the rings drops leave: one in every square, each at its own time and place. */
  #rings(): Node<'vec2'> {
    const at = positionWorld.xz.div(RINGS.cellMm);
    const cell = at.floor();
    const own = fract(sin(dot(cell, vec2(12.9898, 78.233))).mul(43758.5453));
    const age = fract(this.time.mul(RINGS.perS).add(own));
    const from = fract(at)
      .sub(0.5)
      .sub(vec2(own.sub(0.5), fract(own.mul(7.13)).sub(0.5)).mul(0.4));
    const far = length(from);
    const front = far.sub(age.mul(0.42));
    const wave = sin(front.mul(60)).mul(smoothstep(0.09, 0, front.abs()));
    const strength = wave.mul(age.oneMinus()).mul(RINGS.slope);
    return from.div(far.max(0.02)).mul(strength) as Node<'vec2'>;
  }
}
