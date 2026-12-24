import { bakeCopies, COPY_FLOATS, copyHash } from '../assets/bakeCopies';
import {
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from '../gfx/three';

/** How the lumps look: their size (mm), how round, how flat, and how much they differ in size. */
export interface LumpLook {
  readonly radiusMm: number;
  readonly detail: number;
  readonly flatten: number;
  readonly spread: number;
  readonly color: number;
}

const POINT_FLOATS = 3;

/**
 * Something the ants build of soil (M3-02b, M8): low-poly lumps, a few pellets each, in one draw
 * call. Baked again only when it is asked to show others.
 */
export class SoilLumps {
  readonly object: Mesh;
  readonly #lump: IcosahedronGeometry;
  readonly #spread: number;

  constructor(name: string, look: LumpLook) {
    this.#lump = new IcosahedronGeometry(look.radiusMm, look.detail);
    this.#lump.scale(1, look.flatten, 1);
    this.#spread = look.spread;
    const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
    material.color = new Color(look.color);
    this.object = new Mesh(new BufferGeometry(), material);
    this.object.name = name;
    this.object.castShadow = true;
    this.object.receiveShadow = true;
    this.object.visible = false;
  }

  /** Shows the first `count` of `lumps` (their middles: x, y, z … in mm). */
  show(lumps: ArrayLike<number>, count: number): void {
    this.object.visible = count > 0;
    if (count === 0) return;
    const placements = new Float32Array(count * COPY_FLOATS);
    for (let k = 0; k < count; k++) {
      const p = k * COPY_FLOATS;
      const l = k * POINT_FLOATS;
      placements[p] = lumps[l] ?? 0;
      placements[p + 1] = lumps[l + 1] ?? 0;
      placements[p + 2] = lumps[l + 2] ?? 0;
      placements[p + 3] = copyHash(k, 3) * Math.PI * 2;
      placements[p + 4] = 1 + this.#spread * (2 * copyHash(k, 4) - 1);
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
