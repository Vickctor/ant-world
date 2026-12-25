import { cellUv, placeUv, type SurfaceName } from '@view3d/gfx/realistic/surfaceTable';
import { BufferGeometry, Float32BufferAttribute, Uint32BufferAttribute } from '@view3d/gfx/three';
import { SPROUT_KINDS, type SproutKind, sproutNumber } from '@view3d/scene/undergrowthYear';
import { type Vec3, vertexNormals } from './meshMath';
import type { PlantDraw } from './PlantDraw';

/** The rows of the foliage atlas (tools/art/surfaces/foliage.py). */
export const LEAF_KINDS = {
  oval: 0,
  lobed: 1,
  needle: 2,
  fern: 3,
  maple: 4,
  lance: 5,
  petal: 6,
  moss: 7,
} as const;
export type LeafKind = keyof typeof LEAF_KINDS;

const ATLAS_COLUMNS = 4;
const ATLAS_ROWS = 8;
/** A card stays this far inside its tile, so it never reads its neighbour (primitives.py). */
const TILE_INSET = 0.016;

/**
 * Sparse foliage (the low tier, ADR-0151): every third green leaf is left out, the others are
 * this much wider, and all have half the pieces. Petals stay: a flower would show the gap.
 */
const SPARSE = { every: 3, wider: 1.2 } as const;

/** A leaf bent along its middle vein, cut out of the atlas. */
export interface LeafCard {
  readonly foot: Vec3;
  /** Where it points: radians round the vertical, and above the ground. */
  readonly yaw: number;
  readonly pitch: number;
  readonly length: number;
  readonly width: number;
  /** Its tip hangs this share of its length lower. */
  readonly droop: number;
  /** Its edges stand this share of its half width above its vein. */
  readonly fold: number;
  readonly slot: SurfaceName;
  readonly kind: LeafKind;
  /** The atlas's column: 0, 1 a single leaf, 2, 3 a spray of them. */
  readonly column: number;
  /** Pieces along it. */
  readonly pieces: number;
}

/**
 * Collects the undergrowth's plants and stones into one geometry (MR-04) drawn with
 * `NatureMaterial`: smooth normals, and UVs into the palette's cells.
 */
export class PlantMesh implements PlantDraw {
  readonly #positions: number[] = [];
  readonly #normals: number[] = [];
  readonly #uvs: number[] = [];
  readonly #index: number[] = [];
  /** By vertex: what it goes with in the year, and its plant's own number (M7-04). */
  readonly #sprouts: number[] = [];
  /** By vertex, as `leafMarks`: 0, no tree's leaf, and how far the strongest wind bends it (mm). */
  readonly #bends: number[] = [];
  readonly #sparse: boolean;
  #leaves = 0;
  #kind = 0;
  #own = 1;
  #footMm = 0;
  #bend = 0;

  /** `sparse`: with fewer and plainer leaves; stalks and stones stay, the player's ant feels them. */
  constructor(sparse = false) {
    this.#sparse = sparse;
  }

  get coarse(): boolean {
    return this.#sparse && this.#bend > 0;
  }

  /**
   * What is drawn from here on is a plant of `kind` from `seed`, its foot at `footMm`; the wind
   * bends it by `bend` of its height.
   */
  plant(kind: SproutKind, seed: number, footMm: number, bend: number): void {
    this.#kind = SPROUT_KINDS.indexOf(kind);
    this.#own = sproutNumber(seed);
    this.#footMm = footMm;
    this.#bend = bend;
  }

  /** A smooth surface of one colour: `points` as xyz triples, and its triangles. */
  surface(points: readonly number[], triangles: readonly number[], slot: SurfaceName): void {
    const [u, v] = cellUv(slot);
    const normals = vertexNormals(points, triangles);
    const first = this.#positions.length / 3;
    for (let k = 0; k < points.length; k++) {
      this.#positions.push(points[k] ?? 0);
      this.#normals.push(normals[k] ?? 0);
      if (k % 3 !== 0) continue;
      this.#uvs.push(u, v);
      this.#mark(points[k + 1] ?? 0);
    }
    for (const corner of triangles) this.#index.push(first + corner);
  }

  leaf(card: LeafCard): void {
    if (!this.#sparse) {
      this.#card(card);
      return;
    }
    const pieces = Math.ceil(card.pieces / 2);
    if (card.kind === 'petal') {
      this.#card({ ...card, pieces });
      return;
    }
    this.#leaves++;
    if (this.#leaves % SPARSE.every === 0) return;
    this.#card({ ...card, pieces, width: card.width * SPARSE.wider });
  }

  #card(card: LeafCard): void {
    const first = this.#positions.length / 3;
    for (let i = 0; i <= card.pieces; i++) {
      for (let side = -1; side <= 1; side++) this.#leafVertex(card, i / card.pieces, side);
    }
    for (let i = 0; i < card.pieces; i++) {
      for (let k = 0; k < 2; k++) {
        const a = first + i * 3 + k;
        this.#index.push(a, a + 1, a + 4, a, a + 4, a + 3);
      }
    }
  }

  /** Stalks are drawn as surfaces; only the walking ant asks where they stand. */
  stem(): void {}

  /** The geometry, or null when nothing was drawn. */
  build(): BufferGeometry | null {
    if (this.#index.length === 0) return null;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.#positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.#uvs, 2));
    geometry.setAttribute('sprout', new Float32BufferAttribute(this.#sprouts, 2));
    geometry.setAttribute('leaf', new Float32BufferAttribute(this.#bends, 2));
    geometry.setIndex(new Uint32BufferAttribute(this.#index, 1));
    geometry.computeBoundingSphere();
    return geometry;
  }

  #mark(heightMm: number): void {
    this.#sprouts.push(this.#kind, this.#own);
    this.#bends.push(0, Math.max(0, heightMm - this.#footMm) * this.#bend);
  }

  /** The leaf's vertex at `t` (0 foot … 1 tip), on its left (−1), its vein (0) or its right (1). */
  #leafVertex(card: LeafCard, t: number, side: number): void {
    const { foot, yaw, pitch, length, width, droop, fold, slot, kind, column } = card;
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    const [level, rise] = [Math.cos(pitch), Math.sin(pitch)];
    const along = length * t;
    const out = level * along - rise * Math.abs(side) * fold * (width / 2);
    const across = (side * width) / 2;
    const up = rise * along - droop * along * t + level * Math.abs(side) * fold * (width / 2);
    this.#positions.push(
      foot[0] + cos * out - sin * across,
      foot[1] + up,
      foot[2] + sin * out + cos * across,
    );
    // Square to the bent vein, and leaning in over it from the folded edges.
    const slope = rise - 2 * droop * t;
    const lean = -side * fold;
    const [nx, ny, nz] = [-slope * cos - lean * -sin, level, -slope * sin - lean * cos];
    const size = Math.hypot(nx, ny, nz) || 1;
    this.#normals.push(nx / size, ny / size, nz / size);
    const span = 1 - 2 * TILE_INSET;
    const x = (column + TILE_INSET + (span * (side + 1)) / 2) / ATLAS_COLUMNS;
    const y = (LEAF_KINDS[kind] + TILE_INSET + span * t) / ATLAS_ROWS;
    this.#uvs.push(...placeUv(slot, x, y));
    this.#mark(foot[1] + up);
  }
}
