import { BufferAttribute, BufferGeometry, type Quaternion, Vector3 } from '../gfx/three';
import type { Colour } from './plumage';

/** Which bones carry a point, and how much of it each (the shares add up to 1). */
export interface Skin {
  readonly bones: readonly [number, number];
  readonly shares: readonly [number, number];
}

export function carriedBy(bone: number): Skin {
  return { bones: [bone, 0], shares: [1, 0] };
}

export interface BirdPoint {
  readonly at: Vector3;
  readonly normal: Vector3;
  readonly colour: Colour;
  /** Across a feather −1 … 1 and along it 0 … 1; (0, −1) where there is no feather. */
  readonly vane?: readonly [number, number];
  readonly roughness?: number;
}

const BARE = [0, -1] as const;
const DULL = 0.82;

/** Collects the bird's skin and feathers into one mesh with its bones' shares (`BirdRig`). */
export class BirdMesh {
  readonly #position: number[] = [];
  readonly #normal: number[] = [];
  readonly #colour: number[] = [];
  readonly #vane: number[] = [];
  readonly #bones: number[] = [];
  readonly #shares: number[] = [];
  readonly #index: number[] = [];

  get triangles(): number {
    return this.#index.length / 3;
  }

  point({ at, normal, colour, vane = BARE, roughness = DULL }: BirdPoint, skin: Skin): number {
    const own = this.#position.length / 3;
    this.#position.push(at.x, at.y, at.z);
    this.#normal.push(normal.x, normal.y, normal.z);
    this.#colour.push(...colour);
    this.#vane.push(vane[0], vane[1], roughness);
    this.#bones.push(skin.bones[0], skin.bones[1], 0, 0);
    this.#shares.push(skin.shares[0], skin.shares[1], 0, 0);
    return own;
  }

  /** Turned so that it faces the way its corners' normals do. */
  triangle(a: number, b: number, c: number): void {
    const p = this.#position;
    const at = (point: number, axis: number) => p[point * 3 + axis] ?? 0;
    const edge = (to: number) =>
      new Vector3(at(to, 0) - at(a, 0), at(to, 1) - at(a, 1), at(to, 2) - at(a, 2));
    const face = edge(b).cross(edge(c));
    let along = 0;
    for (const corner of [a, b, c]) {
      const n = corner * 3;
      const [x = 0, y = 0, z = 0] = this.#normal.slice(n, n + 3);
      along += face.x * x + face.y * y + face.z * z;
    }
    if (along < 0) this.#index.push(a, c, b);
    else this.#index.push(a, b, c);
  }

  /**
   * A grid of `rows` × `columns` cells over the points of `pointAt`; `closed`: its last column is
   * the first one again.
   */
  sheet(
    rows: number,
    columns: number,
    pointAt: (row: number, column: number) => BirdPoint,
    skinAt: (row: number) => Skin,
  ): void {
    const first = this.#position.length / 3;
    const across = columns + 1;
    for (let i = 0; i <= rows; i++) {
      const skin = skinAt(i);
      for (let j = 0; j <= columns; j++) this.point(pointAt(i, j), skin);
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        const a = first + i * across + j;
        this.triangle(a, a + across, a + 1);
        this.triangle(a + 1, a + across, a + across + 1);
      }
    }
  }

  /** A round rod from `from` to `to`, its radius from `r0` to `r1`, with a rounded end. */
  rod(
    from: Vector3,
    to: Vector3,
    [r0, r1]: readonly [number, number],
    look: { readonly colour: Colour; readonly roughness: number },
    bone: number,
  ): void {
    const along = to.clone().sub(from);
    const side = new Vector3(along.y, along.z, along.x).cross(along).normalize();
    const other = along.clone().cross(side).normalize();
    const skin = carriedBy(bone);
    const rows = [0, 0.5, 0.92, 1];
    this.sheet(
      rows.length - 1,
      ROD_SIDES,
      (row, column) => {
        const t = rows[row] ?? 1;
        const angle = (column / ROD_SIDES) * Math.PI * 2;
        const out = side
          .clone()
          .multiplyScalar(Math.cos(angle))
          .addScaledVector(other, Math.sin(angle));
        const radius = (r0 + (r1 - r0) * t) * (row === rows.length - 1 ? 0.15 : 1);
        const at = from.clone().addScaledVector(along, t).addScaledVector(out, radius);
        return { at, normal: out, ...look };
      },
      () => skin,
    );
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const floats = (values: number[], size: number) =>
      new BufferAttribute(new Float32Array(values), size);
    geometry.setAttribute('position', floats(this.#position, 3));
    geometry.setAttribute('normal', floats(this.#normal, 3));
    geometry.setAttribute('shade', floats(this.#colour, 3));
    geometry.setAttribute('vane', floats(this.#vane, 3));
    geometry.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(this.#bones), 4));
    geometry.setAttribute('skinWeight', floats(this.#shares, 4));
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.#index), 1));
    geometry.computeBoundingSphere();
    return geometry;
  }
}

const ROD_SIDES = 8;

/** A feather's outline: how wide it is along its length, 0 at the root and the tip. */
const OUTLINE = [0.34, 0.8, 1, 0.98, 0.72, 0.12] as const;
/** The small ones', with fewer rows. */
const SMALL_OUTLINE = [0.5, 1, 0.92, 0.3] as const;

export interface FeatherShape {
  readonly at: Vector3;
  readonly turn: Quaternion;
  readonly lengthMm: number;
  /** Half its width on the −x and on the +x side (mm). */
  readonly vanes: readonly [number, number];
  /** How far its tip bends down, and how its edges droop (mm). */
  readonly bend: number;
  readonly droop: number;
  readonly colourAt: (across: number, along: number) => Colour;
  /** Lights it as the body under it, by `soft`; without one its own upper side does. */
  readonly normal?: Vector3;
  readonly soft?: number;
}

/** Adds one feather: a bent blade of six rows, its shaft in the middle. */
export function addFeather(mesh: BirdMesh, feather: FeatherShape, skin: Skin): void {
  const { at, turn, lengthMm, vanes, bend, droop, colourAt } = feather;
  const up = feather.normal ?? new Vector3(0, 1, 0).applyQuaternion(turn);
  const outline = feather.normal ? SMALL_OUTLINE : OUTLINE;
  const last = outline.length - 1;
  mesh.sheet(
    last,
    2,
    (row, column) => {
      const along = row / last;
      const across = column - 1;
      const wide = (outline[row] ?? 0) * (across < 0 ? vanes[0] : vanes[1]);
      const p = new Vector3(
        across * wide,
        -bend * along * along - droop * Math.abs(across),
        // The edges end before the tip does: a rounded end.
        -lengthMm * along * (row === last && across !== 0 ? 0.985 : 1),
      );
      const lean = new Vector3(across * 0.35, 1, 0).applyQuaternion(turn);
      return {
        at: p.applyQuaternion(turn).add(at),
        normal: lean.lerp(up, feather.normal ? (feather.soft ?? 0.65) : 0.4).normalize(),
        colour: colourAt(across, along),
        vane: [across, along],
      };
    },
    () => skin,
  );
}
