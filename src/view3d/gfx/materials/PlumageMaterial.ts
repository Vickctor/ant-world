import { abs, attribute, float, fract, mix, positionWorld, smoothstep, step } from 'three/tsl';
import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import type { GroundVeil } from '../GardenVeil';

type Num = Node<'float'>;
type Vec3 = Node<'vec3'>;

/** Barbs along a feather, their slant, and how deep the lines between them are. */
const BARBS = 15;
const SLANT = 1.1;
const LINE_DEPTH = 0.13;
/** The pale shaft in a feather's middle. */
const SHAFT = { half: 0.07, light: 1.18 } as const;

/**
 * A bird's feathers, skin, beak and eyes in one draw (MV-01). Geometry attributes: `shade` (the
 * colour, linear) and `vane`: x across a feather (−1 … 1), y along it (0 … 1; −1 where there is
 * none), z the roughness. A feather gets its shaft and its fine slanted barbs.
 */
export class PlumageMaterial extends MeshStandardNodeMaterial {
  /** `veil`: the shade of the crowns over the place. */
  constructor(veil: GroundVeil | null) {
    super();
    const vane = attribute('vane', 'vec3');
    const across = abs(vane.x);
    const feathered = step(0, vane.y);
    const barb = fract(vane.y.mul(BARBS).sub(across.mul(SLANT)));
    const line = smoothstep(0.34, 0.5, abs(barb.sub(0.5))).mul(LINE_DEPTH);
    const shaft = smoothstep(SHAFT.half, 0, across).mul(smoothstep(1, 0.6, vane.y));
    const drawn = float(1)
      .sub(line)
      .mul(mix(float(1), float(SHAFT.light), shaft));
    const colour = attribute('shade', 'vec3').mul(mix(float(1), drawn, feathered)) as Vec3;
    this.colorNode = veil
      ? veil.over(colour, positionWorld.x as Num, positionWorld.z as Num)
      : colour;
    this.roughnessNode = vane.z as Num;
    this.metalness = 0;
    this.side = DoubleSide;
  }
}
