import { texture, uniform, uv, vec2 } from 'three/tsl';
import {
  BackSide,
  MeshBasicNodeMaterial,
  RepeatWrapping,
  type Texture,
  type TextureNode,
} from 'three/webgpu';

/**
 * The garden backdrop's material (docs/ASSETS.md "Kert, talaj, fények"): the baked strip of
 * hedge and fence, wrapped `repeats` times around the inside of a cylinder, unlit (the light
 * is baked in), and in the scene's fog like the ground in front of it. Being unlit, it is
 * darkened by hand as the day goes (M1-12): `brightness` 1 by day.
 */
export class BackdropMaterial extends MeshBasicNodeMaterial {
  readonly brightness = uniform(1);
  readonly #map: TextureNode;

  constructor(map: Texture, repeats: number) {
    super();
    this.side = BackSide;
    prepare(map);
    // Seen from inside, the cylinder's u runs right to left: the negative repeat turns it back.
    this.#map = texture(map, uv().mul(vec2(-repeats, 1)));
    this.colorNode = this.#map.mul(this.brightness);
  }

  /** Swaps in the real texture once it has loaded. */
  setMap(map: Texture): void {
    prepare(map);
    this.#map.value = map;
  }
}

function prepare(map: Texture): void {
  if (map.wrapS !== RepeatWrapping) {
    map.wrapS = RepeatWrapping;
    map.needsUpdate = true;
  }
}
