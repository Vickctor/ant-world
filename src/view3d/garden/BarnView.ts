import type { BarnInfo } from '@application/SimulationPort';
import type { Mesh } from '../gfx/three';
import { SoilLumps } from './SoilLumps';

/**
 * A lump of the shell: a few pellets pressed together, rounded and a little flattened, so the
 * rows close into a wall of soil rather than a ring of loose stones.
 */
const LOOK = { radiusMm: 1, detail: 1, flatten: 0.8, spread: 0.18, color: 0x8a6c49 } as const;
const POINT_FLOATS = 3;

/**
 * The aphid barn (M3-02b, ADR-0057): the shell of soil the tenders build round the aphids on
 * the stalk, one low-poly lump for a few pellets, from the bottom up as far as it stands. One
 * draw call, baked again only when a lump joins.
 */
export class BarnView {
  readonly #lumps = new SoilLumps('AphidBarn', LOOK);
  #shown = 0;

  get object(): Mesh {
    return this.#lumps.object;
  }

  sync(barn: BarnInfo | null): void {
    const all = barn ? barn.lumps.length / POINT_FLOATS : 0;
    const count = barn ? Math.round(all * barn.share) : 0;
    if (count === this.#shown) return;
    this.#shown = count;
    this.#lumps.show(barn?.lumps ?? [], count);
  }

  dispose(): void {
    this.#lumps.dispose();
  }
}
