import { attribute, fract, sin, uniform, vec3 } from 'three/tsl';
import { LineBasicNodeMaterial } from 'three/webgpu';

/** Where the rain falls, and how (mm, mm/s). */
export interface RainShape {
  /** The streaks fall from this height to the ground (y = 0)… */
  readonly heightMm: number;
  /** …this long each… */
  readonly streakMm: number;
  /** …at this speed… */
  readonly fallMmPerS: number;
  /** …drifting this far sideways for each mm they fall… */
  readonly slant: number;
  /** …and swaying this far to and fro as they fall (snowflakes, M4-01b; mm). */
  readonly swayMm: number;
  /** Their colour (linear RGB) and how opaque they are at most. */
  readonly colour: readonly [number, number, number];
  readonly opacity: number;
}

/**
 * Rain streaks (M1-09), and snowflakes as short swaying ones (M4-01b): line segments that fall
 * in the vertex shader and wrap round at the ground, so the CPU sets only the time and the
 * opacity. Geometry attribute `drop` holds the
 * streak's (x, z, phase 0–1, end 0 bottom / 1 top).
 */
export class RainMaterial extends LineBasicNodeMaterial {
  /** Seconds; the streaks' fall. */
  readonly time = uniform(0);
  /** 0 … 1: the rain fades in and out. */
  readonly strength = uniform(0);

  constructor(shape: RainShape) {
    super();
    const drop = attribute('drop', 'vec4');
    const fall = fract(drop.z.add(this.time.mul(shape.fallMmPerS / shape.heightMm)));
    const y = fall.oneMinus().mul(shape.heightMm).add(drop.w.mul(shape.streakMm));
    const sway = sin(y.mul(0.035).add(drop.z.mul(40))).mul(shape.swayMm);
    const drift = y.mul(shape.slant).add(sway);
    this.positionNode = vec3(drop.x.add(drift), y, drop.y.add(sway.mul(0.5)));
    this.colorNode = vec3(...shape.colour);
    this.opacityNode = this.strength.mul(drop.w.mul(0.6).add(0.2)).mul(shape.opacity);
    this.transparent = true;
    this.depthWrite = false;
  }
}
