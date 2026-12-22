import type { BarnInfo } from '@application/SimulationPort';
import { bakeCopies, COPY_FLOATS, copyHash } from '../assets/bakeCopies';
import {
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from '../gfx/three';

/**
 * A lump of the shell: a few pellets pressed together (mm), rounded and a little flattened, so the
 * rows close into a wall of soil rather than a ring of loose stones.
 */
const LUMP_RADIUS_MM = 1;
const LUMP_DETAIL = 1;
const LUMP_FLATTEN = 0.8;
/** Soil dried in the sun: a little lighter than the mound's fresh pellets. */
const SOIL_COLOR = 0x8a6c49;
/** Lumps differ a little in size. */
const SIZE_SPREAD = 0.18;
const POINT_FLOATS = 3;

/**
 * The aphid barn (M3-02b, ADR-0057): the shell of soil the tenders build round the aphids on
 * the stalk, one low-poly lump for a few pellets, from the bottom up as far as it stands. One
 * draw call, baked again only when a lump joins.
 */
export class BarnView {
  readonly object: Mesh;
  readonly #lump = new IcosahedronGeometry(LUMP_RADIUS_MM, LUMP_DETAIL);
  #shown = 0;

  constructor() {
    this.#lump.scale(1, LUMP_FLATTEN, 1);
    const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
    material.color = new Color(SOIL_COLOR);
    this.object = new Mesh(new BufferGeometry(), material);
    this.object.name = 'AphidBarn';
    this.object.castShadow = true;
    this.object.receiveShadow = true;
    this.object.visible = false;
  }

  sync(barn: BarnInfo | null): void {
    const all = barn ? barn.lumps.length / POINT_FLOATS : 0;
    const count = barn ? Math.round(all * barn.share) : 0;
    if (count === this.#shown) return;
    this.#shown = count;
    this.object.visible = count > 0;
    if (!barn || count === 0) return;
    const placements = new Float32Array(count * COPY_FLOATS);
    for (let k = 0; k < count; k++) {
      const p = k * COPY_FLOATS;
      const l = k * POINT_FLOATS;
      placements[p] = barn.lumps[l] ?? 0;
      placements[p + 1] = barn.lumps[l + 1] ?? 0;
      placements[p + 2] = barn.lumps[l + 2] ?? 0;
      placements[p + 3] = copyHash(k, 3) * Math.PI * 2;
      placements[p + 4] = 1 + SIZE_SPREAD * (2 * copyHash(k, 4) - 1);
    }
    this.object.geometry.dispose();
    this.object.geometry = bakeCopies(this.#lump, placements, count);
  }

  dispose(): void {
    this.object.geometry.dispose();
    this.#lump.dispose();
    (this.object.material as MeshStandardNodeMaterial).dispose();
  }
}
