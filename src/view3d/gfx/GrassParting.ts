import {
  float,
  length,
  modelWorldMatrix,
  positionLocal,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  ClampToEdgeWrapping,
  DataTexture,
  LinearFilter,
  type Node,
  RedFormat,
  UnsignedByteType,
  Vector2,
} from 'three/webgpu';
import { PARTING_CELL_MM, PARTING_CELLS, type PartingField } from '../garden/partingField';

type Num = Node<'float'>;
type Vec3 = Node<'vec3'>;

/** Close to the ground all the grass is drawn this much lower, so it hides less. */
const LOW = 0.38;
/** Leaves lying up to this high over an ant are seen through (mm), this much of their dots. */
const LITTER_MM = { full: 16, none: 30 } as const;
const LITTER_SHARE = 0.86;
/** Leaves lying up to this high are trodden flat by the one who looks out over them (mm). */
const LOW_LEAF_MM = { full: 9, none: 15 } as const;
/** …this far round her: a leaf has few corners, so it sinks as a whole (mm). */
const PRESSED_MM = { full: 28, none: 62 } as const;
/** They keep this share of their height, clear of the soil. */
const PRESSED_SHARE = 0.06;

/**
 * The `PartingField` on the GPU (M7-05): a small texture and the uniforms the grass and
 * the leaves share. Near the ground the grass is drawn lower, all alike, and never moves for an
 * ant; the leaves over one are cut out dot by dot.
 */
export class GrassParting {
  readonly #texture = fieldTexture();
  readonly #corner = uniform(new Vector2());
  readonly #near = uniform(0);
  readonly #low = uniform(0);
  readonly #among = uniform(0);
  readonly #groundY = uniform(0);
  #empty = true;

  /** Sends up this frame's field; nothing while the camera is far. */
  show(field: PartingField): void {
    this.#near.value = field.near;
    this.#low.value = field.low;
    this.#among.value = field.among ? 1 : 0;
    if (field.near <= 0 && this.#empty) return;
    this.#empty = field.near <= 0;
    this.#corner.value.set(field.x0, field.z0);
    this.#groundY.value = field.groundY;
    const bytes = this.#texture.image.data as Uint8Array;
    const { cells } = field;
    let changed = false;
    for (let o = 0; o < cells.length; o++) {
      const byte = Math.round((cells[o] ?? 0) * 255);
      if (bytes[o] === byte) continue;
      bytes[o] = byte;
      changed = true;
    }
    if (changed) this.#texture.needsUpdate = true;
  }

  /** `blade`: a blade's vertex from its tuft's foot (mm), as high as the grass is drawn now. */
  lower(blade: Vec3): Vec3 {
    const height = float(1).sub(this.#low.mul(LOW));
    return vec3(blade.x, blade.y.mul(height), blade.z) as Vec3;
  }

  /** How much of a leaf lying here is left out (0 … 1), for it covers an ant. */
  bare(): Num {
    const { full, none } = LITTER_MM;
    return this.#at(vec2(positionWorld.x, positionWorld.z) as Node<'vec2'>)
      .mul(this.#near)
      .mul(smoothstep(none, full, positionWorld.y.sub(this.#groundY)))
      .mul(LITTER_SHARE) as Num;
  }

  /** A leaf's vertex, pressed to the ground under an ant's eye (M9-02); `leaf`: 1 on leaves. */
  underFoot(leaf: Num): Vec3 {
    const { full, none } = LOW_LEAF_MM;
    const world = modelWorldMatrix.mul(positionLocal);
    const lift = world.y.sub(this.#groundY).max(0);
    const low = smoothstep(none, full, lift);
    const middle = this.#corner.add((PARTING_CELLS * PARTING_CELL_MM) / 2);
    const away = length(vec2(world.x, world.z).sub(middle));
    const pressed = smoothstep(PRESSED_MM.none, PRESSED_MM.full, away).mul(this.#among);
    const scale = length(modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz);
    const down = lift
      .mul(low)
      .mul(pressed)
      .mul(leaf)
      .mul(1 - PRESSED_SHARE)
      .div(scale);
    return positionLocal.sub(vec3(0, down, 0)) as Vec3;
  }

  dispose(): void {
    this.#texture.dispose();
  }

  #at(place: Node<'vec2'>): Num {
    const at = place.sub(this.#corner).div(PARTING_CELLS * PARTING_CELL_MM);
    return texture(this.#texture, at).level(float(0)).r as Num;
  }
}

/** Linearly filtered, so the leaves fade softly between the cells. */
function fieldTexture(): DataTexture {
  const bytes = new Uint8Array(PARTING_CELLS * PARTING_CELLS);
  const made = new DataTexture(bytes, PARTING_CELLS, PARTING_CELLS, RedFormat, UnsignedByteType);
  made.minFilter = LinearFilter;
  made.magFilter = LinearFilter;
  made.wrapS = ClampToEdgeWrapping;
  made.wrapT = ClampToEdgeWrapping;
  return made;
}
