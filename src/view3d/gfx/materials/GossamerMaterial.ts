import { attribute, positionLocal, sin, uniform, varying, vec3 } from 'three/tsl';
import { LineBasicNodeMaterial, type Node } from 'three/webgpu';

/** How far the middle of a thread swings (mm), and its silk (linear). */
const SWING_MM = 9;
const SILK = [0.85, 0.88, 0.92] as const;

/**
 * Threads of gossamer that hang and swing between the plants (MV-03). Geometry attribute
 * `thread`: x how freely that point swings, 0 at its ends … 1; y the thread's own number, 0 … 1;
 * z how far along it is.
 */
export class GossamerMaterial extends LineBasicNodeMaterial {
  /** The wind's clock (s) and strength, and how well the threads are seen, 0 … 1. */
  readonly time = uniform(0);
  readonly wind = uniform(0);
  readonly strength = uniform(0);

  constructor() {
    super();
    const thread = attribute('thread', 'vec3');
    const phase = thread.y.mul(43);
    const swing = thread.x.mul(SWING_MM).mul(this.wind.mul(0.8).add(0.25));
    const slow = sin(this.time.mul(1.1).add(phase));
    const quick = sin(this.time.mul(2.9).add(phase.mul(2)));
    this.positionNode = positionLocal.add(
      vec3(slow.add(0.5), quick.mul(0.35), slow.mul(0.7).add(quick.mul(0.2))).mul(swing),
    ) as Node<'vec3'>;
    // A glint runs along each as it turns in the light.
    const glint = sin(thread.z.mul(7).add(this.time.mul(0.9)).add(phase))
      .mul(0.5)
      .add(0.5)
      .pow(6);
    this.colorNode = vec3(...SILK);
    this.opacityNode = varying(glint.mul(0.65).add(0.14)).mul(this.strength) as Node<'float'>;
    this.transparent = true;
    this.depthWrite = false;
  }
}
