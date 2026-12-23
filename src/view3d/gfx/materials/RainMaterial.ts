import {
  attribute,
  cameraPosition,
  cross,
  float,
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
import { DoubleSide, MeshBasicNodeMaterial, type Node } from 'three/webgpu';

/** Where the rain falls, and how (mm, mm/s). */
export interface RainShape {
  /** The streaks fall from this height to the ground (y = 0)… */
  readonly heightMm: number;
  /** …this long and this wide each… */
  readonly streakMm: number;
  readonly widthMm: number;
  /** …at this speed… */
  readonly fallMmPerS: number;
  /** …drifting this far sideways for each mm they fall… */
  readonly slant: number;
  /** …and swaying this far to and fro as they fall (snowflakes, M4-01b; mm). */
  readonly swayMm: number;
  /** Their colour (linear RGB) by day, and how opaque they are at most. */
  readonly colour: readonly [number, number, number];
  readonly opacity: number;
  /** Nearer to the camera than this (mm) they thin out: none crosses the picture as a bar. */
  readonly clearMm: number;
}

/**
 * Rain streaks (M1-09), and snowflakes as short swaying ones (M4-01b): thin strips turned to the
 * camera, soft at their edges (MR-06), that fall in the vertex shader and wrap round at the
 * ground, so the CPU sets only the time, the opacity and the light. Geometry attributes: `drop`,
 * the streak's (x, z, phase 0–1), and `corner`, across (−1, 1) and along it (0 bottom, 1 top).
 */
export class RainMaterial extends MeshBasicNodeMaterial {
  /** Seconds; the streaks' fall. */
  readonly time = uniform(0);
  /** 0 … 1: the rain fades in and out. */
  readonly strength = uniform(0);
  /** The day's brightness: the drops only shine by it. */
  readonly light = uniform(1);

  constructor(shape: RainShape) {
    super();
    const drop = attribute('drop', 'vec3');
    const corner = attribute('corner', 'vec2');
    const fall = fract(drop.z.add(this.time.mul(shape.fallMmPerS / shape.heightMm)));
    const y = fall.oneMinus().mul(shape.heightMm);
    const sway = sin(y.mul(0.035).add(drop.z.mul(40))).mul(shape.swayMm);
    const foot = vec3(drop.x.add(y.mul(shape.slant)).add(sway), y, drop.y.add(sway.mul(0.5)));
    const along = normalize(vec3(shape.slant, 1, 0));
    const across = normalize(cross(along, cameraPosition.sub(foot)));
    this.positionNode = foot
      .add(along.mul(corner.y.mul(shape.streakMm)))
      .add(across.mul(corner.x.mul(shape.widthMm / 2))) as Node<'vec3'>;
    const place = varying(corner);
    const middle = vec3(place.x, place.y.mul(2).sub(1), 0);
    const soft = smoothstep(1, 0.2, length(middle)) as Node<'float'>;
    const away = smoothstep(shape.clearMm, shape.clearMm * 2.5, positionView.z.negate());
    this.colorNode = vec3(...shape.colour).mul(this.light);
    this.opacityNode = float(shape.opacity).mul(this.strength).mul(soft).mul(away);
    this.transparent = true;
    this.depthWrite = false;
    this.side = DoubleSide;
  }
}
