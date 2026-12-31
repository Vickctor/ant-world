import { PaintedMaterial } from '../gfx/materials/PaintedMaterial';
import { BufferAttribute, BufferGeometry, Mesh } from '../gfx/three';

/** How far it goes on past the slice, and over the ground (mm). */
const REACH_MM = 460;
const HIGH_MM = 120;
/** The light's grid, and how many soft patches of it fall through the leaves. */
const CELLS = [150, 26] as const;
const GLOWS = 26;
const BLADES = 900;
/** No grass this near the way in (mm). */
const WAY_IN_MM = 22;

type Rgb = readonly [number, number, number];

/** Vertices and faces as they are painted. */
class Painting {
  readonly #positions: number[] = [];
  readonly #colors: number[] = [];
  readonly #index: number[] = [];

  /** Adds a vertex; its number. */
  dot(x: number, y: number, z: number, colour: Rgb): number {
    this.#positions.push(x, y, z);
    this.#colors.push(...colour);
    return this.#positions.length / 3 - 1;
  }

  faces(...vertices: readonly number[]): void {
    this.#index.push(...vertices);
  }

  geometry(): BufferGeometry {
    const made = new BufferGeometry();
    made.setAttribute('position', new BufferAttribute(new Float32Array(this.#positions), 3));
    made.setAttribute('color', new BufferAttribute(new Float32Array(this.#colors), 3));
    made.setIndex(this.#index);
    return made;
  }
}

/**
 * A soft strip of garden over the nest in the film look (ADR-0173): light through leaves, and the
 * grass's feet. `width` and `height` are the slice's, `z` its cut face (mm).
 */
export function skyAbove(
  width: number,
  height: number,
  z: number,
): Mesh<BufferGeometry, PaintedMaterial> {
  const painting = new Painting();
  paintLight(painting, width, height, z);
  paintGrass(painting, width, height, z);
  const mesh = new Mesh(painting.geometry(), new PaintedMaterial());
  mesh.frustumCulled = false;
  mesh.name = 'SkyAbove';
  return mesh;
}

function paintLight(painting: Painting, width: number, height: number, z: number): void {
  const [nx, ny] = CELLS;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const [u, v] = [i / nx, j / ny];
      const g = Math.min(1.3, lightAt(u, v));
      const colour: Rgb = [0.075 + 0.5 * g, 0.115 + 0.52 * g, 0.045 + 0.2 * g];
      const x = -REACH_MM + (width + 2 * REACH_MM) * u;
      const a = painting.dot(x, height - 6 + HIGH_MM * v, z - 60, colour);
      const b = a + nx + 1;
      if (i < nx && j < ny) painting.faces(a, a + 1, b + 1, a, b + 1, b);
    }
}

/** How much light falls through the leaves at (u, v), 0 … 1 across and up. */
function lightAt(u: number, v: number): number {
  let glow = 0;
  for (let k = 0; k < GLOWS; k++) {
    const away = Math.hypot((u - hash(k)) * 9, (v - 0.2 - hash(k + 50) * 0.9) * 1.6);
    const size = 0.16 + 0.22 * hash(k + 90);
    glow += Math.exp(-((away / size) ** 2)) * (0.4 + 0.6 * hash(k + 20));
  }
  return glow;
}

function paintGrass(painting: Painting, width: number, height: number, z: number): void {
  for (let k = 0; k < BLADES; k++) {
    const x = -REACH_MM + (width + 2 * REACH_MM) * hash(k * 1.7);
    if (Math.abs(x - width / 2) < WAY_IN_MM) continue;
    const tall = 5 + 20 * hash(k * 3.1) ** 1.6;
    const lean = (hash(k * 5.3) - 0.5) * 14;
    const wide = 0.35 + 0.5 * hash(k * 7.7);
    const deep = z - 30 * hash(k * 9.1);
    const lit = 0.5 + 0.8 * hash(k * 11.3);
    const foot: Rgb = [0.03 * lit, 0.042 * lit, 0.012 * lit];
    const tip: Rgb = [0.17 * lit, 0.26 * lit, 0.05 * lit];
    const [bent, half] = [x + lean * 0.3, height + tall * 0.55];
    const a = painting.dot(x - wide, height - 2, deep, foot);
    painting.dot(x + wide, height - 2, deep, foot);
    painting.dot(bent + wide * 0.7, half, deep, tip);
    painting.dot(bent - wide * 0.7, half, deep, tip);
    painting.dot(x + lean, height + tall, deep, tip);
    painting.faces(a, a + 1, a + 2, a, a + 2, a + 3, a + 3, a + 2, a + 4);
  }
}

/** Always the same scatter, 0 … 1. */
function hash(k: number): number {
  const s = Math.sin(k * 12.9898 + 4.1) * 43758.5453;
  return s - Math.floor(s);
}
