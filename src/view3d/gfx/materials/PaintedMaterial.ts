import { float, luminance, mix, uniform, vec3, vertexColor } from 'three/tsl';
import { DoubleSide, MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import type { MutableSeasonKey } from '../../scene/seasonLook';
import { SeasonLook } from '../SeasonLook';

/** Under snow the painted light and shade stay, in white: the darkest this bright… */
const SNOW_SHADE = 0.22;
/** …and the rest this much brighter than it was painted. */
const SNOW_GAIN = 1.5;

/**
 * Plants painted in their own light: no lamp and no haze touches them, but they turn with the
 * season, lie under the snow and dim with the day.
 */
export class PaintedMaterial extends MeshBasicNodeMaterial {
  readonly #look = new SeasonLook();
  readonly #snow = uniform(0);
  readonly #day = uniform(1);

  constructor() {
    super();
    const painted = vertexColor().rgb as Node<'vec3'>;
    const turned = this.#look.plants(painted, float(1));
    const white = vec3(0.86, 0.9, 0.96).mul(
      luminance(painted).mul(SNOW_GAIN).add(SNOW_SHADE).min(1),
    );
    this.colorNode = mix(turned, white, this.#snow).mul(this.#day);
    this.side = DoubleSide;
    this.fog = false;
  }

  /** The season's greens, the snow cover (0 … 1), and the day's brightness, 1 by day. */
  setSeason(key: MutableSeasonKey, snow: number, brightness: number): void {
    this.#look.set(key, 0, snow);
    this.#snow.value = snow;
    this.#day.value = brightness;
  }
}
