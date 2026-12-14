import { attribute, fract, uniform, vec3 } from 'three/tsl';
import { Color, LineBasicNodeMaterial } from 'three/webgpu';

/** The streaks' colour: a pale, cool grey. */
const RAIN_COLOR = new Color(0.78, 0.84, 0.9);

/** Where the rain falls, and how (mm, mm/s). */
export interface RainShape {
  /** The streaks fall from this height to the ground (y = 0)… */
  readonly heightMm: number;
  /** …this long each… */
  readonly streakMm: number;
  /** …at this speed… */
  readonly fallMmPerS: number;
  /** …drifting this far sideways for each mm they fall. */
  readonly slant: number;
}

/**
 * Rain streaks (M1-09): line segments that fall in the vertex shader and wrap round at the
 * ground, so the CPU sets only the time and the opacity. Geometry attribute `drop` holds the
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
    const drift = y.mul(shape.slant);
    this.positionNode = vec3(drop.x.add(drift), y, drop.y);
    this.colorNode = vec3(RAIN_COLOR.r, RAIN_COLOR.g, RAIN_COLOR.b);
    this.opacityNode = this.strength.mul(drop.w.mul(0.6).add(0.2));
    this.transparent = true;
    this.depthWrite = false;
  }
}
