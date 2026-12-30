import { BufferAttribute, BufferGeometry, Color } from '../gfx/three';

/**
 * An amber insect or a pink fruit on dark, in a cream edge: it stands out from grass, soil and
 * litter alike, and is not taken for a flower.
 */
const PAPER = 0xfff3d2;
const INK = 0x2b190c;
const AMBER = 0xffb83d;
const FRUIT = 0xff6f8e;
const LEAF = 0x9ee05a;
/** The spider's own: the minimap's red. */
const DANGER = 0xd9301a;

/**
 * The marks' measures (px): the tip is this far over the point marked, and the head's middle
 * and radius. All of it stays under the slips of `FoeSigns`, which hang 34 px over the insect.
 */
const TIP_PX = 3;
export const MARK_HEAD = { atPx: 19, radiusPx: 12 } as const;

/** A side's legs: how high each starts at the body and ends (px from the head's middle). */
const LEGS = [
  [2.2, 4.6],
  [-0.8, -1],
  [-3.2, -5.8],
] as const;

type Point = readonly [x: number, y: number];

/** Flat, one-coloured, convex pieces, each drawn over the ones before it. */
class Pieces {
  readonly #points: number[] = [];
  readonly #colors: number[] = [];
  readonly #index: number[] = [];

  add(color: number, points: readonly Point[]): this {
    const first = this.#points.length / 3;
    const { r, g, b } = new Color(color);
    for (const [x, y] of points) {
      this.#points.push(x, y, 0);
      this.#colors.push(r, g, b);
    }
    for (let k = 2; k < points.length; k++) this.#index.push(first, first + k - 1, first + k);
    return this;
  }

  geometry(): BufferGeometry {
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(Float32Array.from(this.#points), 3));
    made.setAttribute('color', new BufferAttribute(Float32Array.from(this.#colors), 3));
    made.setIndex(this.#index);
    return made;
  }
}

/** The dark round pin in its cream edge, for a picture to go on. */
function roundPin(): Pieces {
  const { atPx, radiusPx } = MARK_HEAD;
  const inner = radiusPx - 1.6;
  return new Pieces()
    .add(PAPER, pointer(6.5, TIP_PX, atPx - 6))
    .add(PAPER, oval(0, atPx, radiusPx, radiusPx))
    .add(INK, pointer(4.2, TIP_PX + 2.8, atPx - 6))
    .add(INK, oval(0, atPx, inner, inner));
}

/** A round pin with a beetle on it: an insect to hunt. */
export function preyMarkShape(): BufferGeometry {
  const { atPx } = MARK_HEAD;
  const pieces = roundPin();
  for (const side of [-1, 1]) {
    for (const [from, to] of LEGS) {
      pieces.add(AMBER, bar([side, atPx + from], [side * 7.2, atPx + to], 0.8));
    }
  }
  return pieces
    .add(AMBER, oval(0, atPx - 1.4, 3.8, 5.6))
    .add(AMBER, oval(0, atPx + 5.4, 2.4, 2.1))
    .geometry();
}

/** A round pin with a fruit and its leaf on it: a plant's food to fetch (M8-18). */
export function fruitMarkShape(): BufferGeometry {
  const { atPx } = MARK_HEAD;
  return roundPin()
    .add(FRUIT, oval(-2.4, atPx - 1.8, 4.2, 5))
    .add(FRUIT, oval(2.4, atPx - 1.8, 4.2, 5))
    .add(PAPER, bar([0, atPx + 2], [-0.8, atPx + 7], 0.7))
    .add(LEAF, [
      [-0.2, atPx + 3.6],
      [2, atPx + 3.6],
      [6, atPx + 7.6],
      [2.2, atPx + 7.4],
    ])
    .geometry();
}

/** A red triangle on its tip with an exclamation mark: danger, by its shape too. */
export function dangerMarkShape(): BufferGeometry {
  const top = MARK_HEAD.atPx + MARK_HEAD.radiusPx;
  const triangle = (half: number, up: number, tip: number): Point[] => [
    [-half, up],
    [0, tip],
    [half, up],
  ];
  return new Pieces()
    .add(PAPER, triangle(15, top, TIP_PX))
    .add(DANGER, triangle(12, top - 1.7, TIP_PX + 3.8))
    .add(PAPER, [
      [-1.8, top - 4],
      [-1.1, top - 12.6],
      [1.1, top - 12.6],
      [1.8, top - 4],
    ])
    .add(PAPER, oval(0, top - 15.6, 1.5, 1.5))
    .geometry();
}

function pointer(half: number, tip: number, top: number): Point[] {
  return [
    [-half, top],
    [0, tip],
    [half, top],
  ];
}

function oval(x: number, y: number, across: number, up: number): Point[] {
  const corners = 24;
  return Array.from({ length: corners }, (_, k): Point => {
    const turn = (k / corners) * Math.PI * 2;
    return [x + Math.cos(turn) * across, y + Math.sin(turn) * up];
  });
}

/** A straight line from `a` to `b`, `half` its width to each side. */
function bar(a: Point, b: Point, half: number): Point[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const x = (-(b[1] - a[1]) / length) * half;
  const y = ((b[0] - a[0]) / length) * half;
  return [
    [a[0] + x, a[1] + y],
    [a[0] - x, a[1] - y],
    [b[0] - x, b[1] - y],
    [b[0] + x, b[1] + y],
  ];
}
