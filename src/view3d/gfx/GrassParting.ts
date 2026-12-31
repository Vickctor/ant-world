import {
  float,
  length,
  max,
  modelWorldMatrix,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  step,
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
  Vector4,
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
/** Under a bird the grass bends away this near, and its wings blow this far (mm). */
const TREAD_MM = { full: 9, none: 34 } as const;
const GUST_MM = { full: 30, none: 210 } as const;
/** They lift a fallen leaf this much (mm). */
const LEAF_UP_MM = 7;
/** So many pits in the ground at most, and what lies in one up to this high goes under (mm). */
const PITS = 2;
const SWALLOWED_MM = { full: 22, none: 34 } as const;
/** So deep that nothing of it shows (mm). */
const UNDER_MM = 60;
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
  /** The bird on the clearing (MV-01): where it is, how it treads the grass, the air it moves. */
  readonly #bird = uniform(new Vector2());
  readonly #tread = uniform(0);
  readonly #gust = uniform(0);
  readonly #gustS = uniform(0);
  /** How wide it treads, times a small bird's (MV-05: the bigger animals). */
  readonly #wide = uniform(1);
  /** The antlions' pits (MV-04): x, z, radius (mm, 0: none), the ground's height there. */
  readonly #pits = Array.from({ length: PITS }, () => uniform(new Vector4()));
  #empty = true;
  #field: PartingField | null = null;

  /** Sends up this frame's field; nothing while the camera is far. */
  show(field: PartingField): void {
    this.#field = field;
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

  /** How bare something that crawls there has made (x, z), 0 … 1; 0 from afar (MV-03). */
  at(x: number, z: number): number {
    const field = this.#field;
    return field && field.near > 0 ? field.at(x, z) : 0;
  }

  /** `blade`: a blade's vertex from its tuft's foot (mm), as high as the grass is drawn now. */
  lower(blade: Vec3): Vec3 {
    const height = float(1).sub(this.#low.mul(LOW));
    return vec3(blade.x, blade.y.mul(height), blade.z) as Vec3;
  }

  /**
   * A bird at (x, z): it bends the grass it stands in by `tread` (0 … 1), and its wings blow at
   * what lies round it by `gust` (0 … 1); `seconds` runs with it. `wide`: how much wider
   * than a small bird it treads.
   */
  stir(x: number, z: number, tread: number, gust: number, seconds: number, wide = 1): void {
    this.#wide.value = wide;
    this.#bird.value.set(x, z);
    this.#tread.value = tread;
    this.#gust.value = gust;
    this.#gustS.value = seconds;
  }

  /** No bird any more. */
  still(): void {
    this.#tread.value = 0;
    this.#gust.value = 0;
  }

  /** `blade` as `lower` left it, of a tuft standing at `place` (x, z): bent away from the bird. */
  bent(blade: Vec3, place: Node<'vec2'>): Vec3 {
    const away = place.sub(this.#bird);
    const far = length(away).add(0.01);
    const shaking = sin(this.#gustS.mul(41).sub(far.mul(0.11)).add(place.x.mul(0.7)));
    const blown = smoothstep(GUST_MM.none, GUST_MM.full, far)
      .mul(this.#gust)
      .mul(shaking.mul(0.4).add(0.6));
    const trodden = smoothstep(
      this.#wide.mul(TREAD_MM.none),
      this.#wide.mul(TREAD_MM.full),
      far,
    ).mul(this.#tread);
    const lean = blown.add(trodden).min(1.1).mul(blade.y);
    const out = away.div(far).mul(lean);
    return vec3(blade.x.add(out.x), blade.y.sub(lean.mul(0.45)), blade.z.add(out.y)) as Vec3;
  }

  /** Clears pit number `k` of what lies there: the larva throws it out. `radiusMm` 0: no pit. */
  dig(k: number, x: number, y: number, z: number, radiusMm: number): void {
    this.#pits[k]?.value.set(x, z, radiusMm, y);
  }

  /** How far (mm, in the world) a vertex goes down for a pit. */
  #swallowed(world: Node<'vec4'>): Num {
    let share = float(0) as Num;
    for (const pit of this.#pits) {
      const off = length(vec2(world.x, world.z).sub(pit.xy));
      const edge = pit.z.max(1);
      const inside = smoothstep(edge, edge.mul(0.86), off).mul(step(0.5, pit.z));
      const low = smoothstep(SWALLOWED_MM.none, SWALLOWED_MM.full, world.y.sub(pit.w));
      share = max(share, inside.mul(low)) as Num;
    }
    return share.mul(UNDER_MM) as Num;
  }

  /** `at` (a vertex, in its own place) sunk where a pit is dug. */
  overPits(at: Vec3): Vec3 {
    const world = modelWorldMatrix.mul(vec4(at, 1)) as Node<'vec4'>;
    const scale = length(modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz);
    return at.sub(vec3(0, this.#swallowed(world).div(scale), 0)) as Vec3;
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
    const off = vec2(world.x, world.z).sub(this.#bird);
    const flutter = sin(this.#gustS.mul(33).add(world.x.mul(0.19)).add(world.z.mul(0.23)));
    const up = smoothstep(GUST_MM.none, GUST_MM.full, length(off))
      .mul(this.#gust)
      .mul(flutter.mul(0.5).add(0.5))
      .mul(LEAF_UP_MM);
    const scale = length(modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz);
    const down = lift
      .mul(low)
      .mul(pressed)
      .mul(leaf)
      .mul(1 - PRESSED_SHARE)
      .sub(up.mul(leaf))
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
