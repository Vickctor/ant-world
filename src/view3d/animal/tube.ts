import { type BirdMesh, carriedBy, type Skin } from '../bird/BirdMesh';
import type { Colour } from '../bird/plumage';
import { Vector3 } from '../gfx/three';

export type At = readonly [number, number, number];

/** One cross-section: its middle, half its width and height (mm), and the bone that carries it. */
export interface TubeSection {
  readonly at: At;
  readonly r: readonly [number, number];
  readonly bone: number;
}

export interface Look {
  readonly colour: Colour;
  readonly roughness?: number;
}

export interface TubeShape {
  /** Along its middle; the first and the last one should be thin, to close it. */
  readonly sections: readonly TubeSection[];
  readonly rows: number;
  readonly sides: number;
  /** Which way its width lies; the animal's left without it. */
  readonly across?: At;
  /** The lower and the upper half's height, times the sections' own. */
  readonly below?: number;
  readonly above?: number;
  /** A limb, bent every way: `up` is then how much its skin faces the sky, not its own back. */
  readonly limb?: boolean;
  /** At `along` (0 … 1) and `up` (1 on its back … −1 under it), where the skin is at `p`. */
  readonly look: (along: number, up: number, p: Vector3) => Look;
  /** How far the skin stands out at `p` (mm). */
  readonly bump?: (p: Vector3) => number;
}

/** Between the angles and shares the surface's slope is measured. */
const STEP = 1e-3;

/** A body, a limb or a tail: a smooth tube through its sections, bent as its bones do. */
export function addTube(mesh: BirdMesh, shape: TubeShape): void {
  const { rows, sides, look } = shape;
  mesh.sheet(
    rows,
    sides,
    (row, column) => {
      const [t, turn] = [row / rows, (column / sides) * 2 * Math.PI];
      const at = skinAt(shape, t, turn);
      const normal = normalAt(shape, t, turn, at);
      return { at, normal, ...look(t, shape.limb ? normal.y : Math.sin(turn), at) };
    },
    (row) => heldAt(shape.sections, row / rows),
  );
}

/** Where a tube's skin is at `t` along it and `turn` round it, and which way it faces there. */
export function onTube(shape: TubeShape, t: number, turn: number) {
  const at = skinAt(shape, t, turn);
  return { at, normal: normalAt(shape, t, turn, at), skin: heldAt(shape.sections, t) };
}

function skinAt(shape: TubeShape, t: number, turn: number): Vector3 {
  const { below = 1, above = 1, bump } = shape;
  const middle = spineAt(shape, t);
  const along = spineAt(shape, Math.min(1, t + STEP)).sub(spineAt(shape, Math.max(0, t - STEP)));
  along.normalize();
  const side = new Vector3(...(shape.across ?? [1, 0, 0]));
  side.addScaledVector(along, -side.dot(along)).normalize();
  const up = along.clone().cross(side);
  const [wide, high] = [thickAt(shape, t, 0), thickAt(shape, t, 1)];
  const s = Math.sin(turn);
  const out = side
    .multiplyScalar(Math.cos(turn) * wide)
    .addScaledVector(up, s * high * (s < 0 ? below : above));
  const p = middle.add(out);
  const by = bump?.(p) ?? 0;
  return by === 0 ? p : p.addScaledVector(out.normalize(), by);
}

function normalAt(shape: TubeShape, t: number, turn: number, at: Vector3): Vector3 {
  const [t0, t1] = [Math.max(0, t - STEP * 4), Math.min(1, t + STEP * 4)];
  const along = skinAt(shape, t1, turn).sub(skinAt(shape, t0, turn));
  const round = skinAt(shape, t, turn + STEP * 8).sub(skinAt(shape, t, turn - STEP * 8));
  const normal = round.cross(along);
  const middle = spineAt(shape, t);
  if (normal.lengthSq() < 1e-14) {
    return spineAt(shape, t1)
      .sub(spineAt(shape, t0))
      .multiplyScalar(t < 0.5 ? -1 : 1)
      .normalize();
  }
  normal.normalize();
  return normal.dot(at.clone().sub(middle)) < 0 ? normal.negate() : normal;
}

function spineAt({ sections }: TubeShape, t: number): Vector3 {
  const value = (axis: 0 | 1 | 2) => smooth(sections, t, (section) => section.at[axis]);
  return new Vector3(value(0), value(1), value(2));
}

function thickAt({ sections }: TubeShape, t: number, axis: 0 | 1): number {
  return Math.max(
    0,
    smooth(sections, t, (section) => section.r[axis]),
  );
}

/** A smooth curve through the sections' own values (Catmull–Rom). */
function smooth(
  sections: readonly TubeSection[],
  t: number,
  of: (section: TubeSection) => number,
): number {
  const last = sections.length - 1;
  const at = Math.min(last, Math.max(0, t * last));
  const k = Math.min(last - 1, Math.floor(at));
  const f = at - k;
  const value = (n: number) => of(sections[Math.min(last, Math.max(0, n))] as TubeSection);
  const [a, b, c, d] = [value(k - 1), value(k), value(k + 1), value(k + 2)];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

function heldAt(sections: readonly TubeSection[], t: number): Skin {
  const at = t * (sections.length - 1);
  const k = Math.min(sections.length - 2, Math.floor(at));
  const share = at - k;
  const [one, two] = [sections[k]?.bone ?? 0, sections[k + 1]?.bone ?? 0];
  return one === two ? carriedBy(one) : { bones: [one, two], shares: [1 - share, share] };
}

/** A ball, or an egg by its three radii; `lookAt` is asked the way out from its middle. */
export function addBall(
  mesh: BirdMesh,
  middle: At,
  radii: number | At,
  bone: number,
  lookAt: (way: Vector3) => Look,
  [rows, sides]: readonly [number, number] = [8, 12],
): void {
  const [rx, ry, rz] = typeof radii === 'number' ? [radii, radii, radii] : radii;
  mesh.sheet(
    rows,
    sides,
    (row, column) => {
      const [down, turn] = [(row / rows) * Math.PI, (column / sides) * 2 * Math.PI];
      const way = new Vector3(
        Math.sin(down) * Math.cos(turn),
        Math.cos(down),
        Math.sin(down) * Math.sin(turn),
      );
      return {
        at: new Vector3(middle[0] + way.x * rx, middle[1] + way.y * ry, middle[2] + way.z * rz),
        normal: new Vector3(way.x / rx, way.y / ry, way.z / rz).normalize(),
        ...lookAt(way),
      };
    },
    () => carriedBy(bone),
  );
}

export interface Bristle {
  readonly at: Vector3;
  readonly way: Vector3;
  /** Its length and half its thickness (mm). */
  readonly mm: readonly [number, number];
  /** At its root, its middle and its tip. */
  readonly colours: readonly [Colour, Colour, Colour];
  readonly skin: Skin;
  /** It is lit as the coat that faces `normal`, by this share, not as a rod of its own. */
  readonly normal: Vector3;
  readonly soft: number;
}

const BRISTLE_ROWS = [0, 0.55, 1];

/** A hair: a narrow flat blade, or a `round` spine of three sides. */
export function addBristle(mesh: BirdMesh, bristle: Bristle, round = false): void {
  const { at, way, mm, colours, skin, normal, soft } = bristle;
  const side = round
    ? new Vector3(way.y, way.z, way.x).cross(way).normalize()
    : normal.clone().cross(way).normalize();
  const other = way.clone().cross(side);
  mesh.sheet(
    2,
    round ? 3 : 1,
    (row, column) => {
      const turn = round ? (column / 3) * 2 * Math.PI : column * Math.PI;
      const out = side
        .clone()
        .multiplyScalar(Math.cos(turn))
        .addScaledVector(other, Math.sin(turn));
      const thick = mm[1] * (row === 2 ? 0.06 : 1 - 0.25 * row);
      return {
        at: at
          .clone()
          .addScaledVector(way, (BRISTLE_ROWS[row] ?? 1) * mm[0])
          .addScaledVector(out, thick),
        normal: out.lerp(normal, soft).normalize(),
        colour: colours[row] ?? colours[2],
        roughness: 0.7,
      };
    },
    () => skin,
  );
}

/** The other side's: mirrored across the animal's middle. */
export function sided([x, y, z]: At, side: 1 | -1): At {
  return [x * side, y, z];
}
