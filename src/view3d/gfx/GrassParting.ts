import { float, positionWorld, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl';
import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  type Node,
  RGBAFormat,
  UnsignedByteType,
  Vector2,
} from 'three/webgpu';
import {
  PARTING_CELL_MM,
  PARTING_CELLS,
  PARTING_CHANNELS,
  type PartingField,
} from '../garden/partingField';

type Num = Node<'float'>;
type Vec3 = Node<'vec3'>;

/** Close to the ground all the grass is drawn this much lower, so it hides less. */
const LOW = 0.38;
/** A blade that gives way keeps this much of its height, and its tip leans this far (mm). */
const BOWED = 0.16;
const LEAN_MM = 15;
/** Leaves lying up to this high over an ant are seen through (mm), this much of their dots. */
const LITTER_MM = { full: 16, none: 30 } as const;
const LITTER_SHARE = 0.86;

/**
 * The `PartingField` on the GPU (M7-05): a small texture and two uniforms the grass and the
 * leaves share. The grass bends in its vertex stage; the leaves are cut out dot by dot.
 */
export class GrassParting {
  readonly #texture = fieldTexture();
  readonly #corner = uniform(new Vector2());
  readonly #near = uniform(0);
  readonly #groundY = uniform(0);
  #empty = true;

  /** Sends up this frame's field; nothing while the camera is far. */
  show(field: PartingField): void {
    this.#near.value = field.near;
    if (field.near <= 0 && this.#empty) return;
    this.#empty = field.near <= 0;
    this.#corner.value.set(field.x0, field.z0);
    this.#groundY.value = field.groundY;
    const bytes = this.#texture.image.data as Uint8Array;
    const { cells } = field;
    for (let o = 0; o < cells.length; o += PARTING_CHANNELS) {
      bytes[o] = 128 + Math.round((cells[o] ?? 0) * 127);
      bytes[o + 1] = 128 + Math.round((cells[o + 1] ?? 0) * 127);
      bytes[o + 2] = Math.round((cells[o + 2] ?? 0) * 255);
      bytes[o + 3] = Math.round((cells[o + 3] ?? 0) * 255);
    }
    this.#texture.needsUpdate = true;
  }

  /** `blade`: a blade's vertex from its tuft's foot (mm), `t` up it, for a tuft at `foot`. */
  bend(blade: Vec3, t: Num, foot: Node<'vec2'>): Vec3 {
    const here = this.#at(foot);
    const bow = here.z.mul(this.#near);
    const height = float(1)
      .sub(this.#near.mul(LOW))
      .mul(float(1).sub(bow.mul(1 - BOWED)));
    const lean = here.xy
      .sub(128 / 255)
      .mul(2 * LEAN_MM)
      .mul(this.#near)
      .mul(t);
    return vec3(blade.x.add(lean.x), blade.y.mul(height), blade.z.add(lean.y)) as Vec3;
  }

  /** How much of a leaf lying here is left out (0 … 1), for it covers an ant. */
  bare(): Num {
    const { full, none } = LITTER_MM;
    return this.#at(vec2(positionWorld.x, positionWorld.z) as Node<'vec2'>)
      .w.mul(this.#near)
      .mul(smoothstep(none, full, positionWorld.y.sub(this.#groundY)))
      .mul(LITTER_SHARE) as Num;
  }

  dispose(): void {
    this.#texture.dispose();
  }

  #at(place: Node<'vec2'>): Node<'vec4'> {
    const at = place.sub(this.#corner).div(PARTING_CELLS * PARTING_CELL_MM);
    return texture(this.#texture, at).level(float(0)) as unknown as Node<'vec4'>;
  }
}

/** Linearly filtered, so the grass opens softly between the cells. */
function fieldTexture(): DataTexture {
  const bytes = new Uint8Array(PARTING_CELLS * PARTING_CELLS * PARTING_CHANNELS);
  const made = new DataTexture(bytes, PARTING_CELLS, PARTING_CELLS, RGBAFormat, UnsignedByteType);
  made.minFilter = LinearFilter;
  made.magFilter = LinearFilter;
  made.wrapS = ClampToEdgeWrapping;
  made.wrapT = ClampToEdgeWrapping;
  return made;
}
