import type { ColonyLabor } from '../labor/ColonyLabor';
import { REGION_SURFACE } from '../world/Region';

/** Finds the ant nearest a point of the garden's ground. */
export interface AntsNear {
  /** Writes the place (x, z) of the nearest ant within `radiusMm`; false when there is none. */
  nearest(x: number, z: number, radiusMm: number, out: Float32Array): boolean;
}

/** The colony's walking ants (MS-08): a plain look through them all, a few times a second. */
export class ColonyAntsNear implements AntsNear {
  readonly #labor: ColonyLabor;
  readonly #at = new Float32Array(3);

  constructor(labor: ColonyLabor) {
    this.#labor = labor;
  }

  nearest(x: number, z: number, radiusMm: number, out: Float32Array): boolean {
    const { agents, moves } = this.#labor;
    const at = this.#at;
    let best = radiusMm * radiusMm;
    let found = false;
    for (let i = 0; i < agents.count; i++) {
      if (moves.region[i] !== REGION_SURFACE) continue;
      moves.position(i, at, 0);
      const dx = (at[0] ?? 0) - x;
      const dz = (at[2] ?? 0) - z;
      const gap = dx * dx + dz * dz;
      if (gap > best) continue;
      best = gap;
      found = true;
      out[0] = at[0] ?? 0;
      out[1] = at[2] ?? 0;
    }
    return found;
  }
}
