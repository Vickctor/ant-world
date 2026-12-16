import { GranularSettler } from './GranularSettler';
import type { SurfaceTerrain } from './SurfaceTerrain';

/** How the mound grows (`LABOR_BALANCE.dig.mound`). */
export interface MoundRules {
  /** Tangent of the angle of repose: loose soil lies no steeper. */
  readonly reposeSlope: number;
  /** No soil lies this close to the entrance's centre (mm): the hole stays open. */
  readonly clearRadiusMm: number;
  /** Samples the settling looks at per pellet at most. */
  readonly settleSteps: number;
}

/**
 * The crater-like mound around the nest entrance (M3-01b, ADR-0054): a pellet dropped at
 * (x, z) raises the four samples around it by its volume, split by how near they are, then
 * the soil settles to the angle of repose (`GranularSettler`). The samples around the hole
 * get none, so the entrance stays open. The volume is kept exactly, up to float rounding.
 */
export class EntranceMound {
  readonly #terrain: SurfaceTerrain;
  readonly #x: number;
  readonly #z: number;
  readonly #clearMm: number;
  readonly #blocked: Uint8Array;
  readonly #settler: GranularSettler;
  readonly #corner = new Int32Array(4);
  readonly #weight = new Float64Array(4);

  constructor(
    terrain: SurfaceTerrain,
    entrance: { readonly x: number; readonly z: number },
    rules: MoundRules,
  ) {
    this.#terrain = terrain;
    this.#x = entrance.x;
    this.#z = entrance.z;
    this.#clearMm = rules.clearRadiusMm;
    const side = terrain.side;
    this.#blocked = new Uint8Array(side * side);
    for (let k = 0; k < this.#blocked.length; k++) {
      const x = -terrain.halfMm + (k % side) * terrain.cellMm;
      const z = -terrain.halfMm + Math.floor(k / side) * terrain.cellMm;
      if (Math.hypot(x - entrance.x, z - entrance.z) < rules.clearRadiusMm) this.#blocked[k] = 1;
    }
    this.#settler = new GranularSettler(side * side, rules.reposeSlope, rules.settleSteps);
  }

  /** Drops `mm3` of soil at (x, z) mm: the mound grows there and settles. */
  deposit(mm3: number, x: number, z: number): void {
    const terrain = this.#terrain;
    const raise = terrain.raised;
    if (!raise || !(mm3 > 0)) return;
    let total = this.#corners(x, z);
    if (!(total > 0)) total = this.#outside(x, z);
    if (!(total > 0)) return;
    const area = terrain.cellMm * terrain.cellMm;
    for (let c = 0; c < 4; c++) {
      const w = this.#weight[c] ?? 0;
      if (w > 0) terrain.raise(this.#corner[c] ?? 0, (mm3 * w) / total / area);
    }
    for (let c = 0; c < 4; c++) {
      if ((this.#weight[c] ?? 0) > 0)
        this.#settler.settle(terrain, this.#corner[c] ?? 0, this.#blocked);
    }
    raise.remember(x, z);
  }

  /** Fills the four samples around (x, z) and their weights (none on the hole); their sum. */
  #corners(x: number, z: number): number {
    const terrain = this.#terrain;
    const side = terrain.side;
    const n = terrain.cells;
    const gx = Math.min(Math.max((x + terrain.halfMm) / terrain.cellMm, 0), n - 1e-6);
    const gz = Math.min(Math.max((z + terrain.halfMm) / terrain.cellMm, 0), n - 1e-6);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    let total = 0;
    for (let c = 0; c < 4; c++) {
      const di = c & 1;
      const dj = c >> 1;
      const k = (j + dj) * side + i + di;
      const w = (di ? fx : 1 - fx) * (dj ? fz : 1 - fz);
      this.#corner[c] = k;
      this.#weight[c] = this.#blocked[k] === 1 ? 0 : w;
      total += this.#weight[c] ?? 0;
    }
    return total;
  }

  /** A pellet on the hole goes just outside it, away from the centre (or towards +x). */
  #outside(x: number, z: number): number {
    const dx = x - this.#x;
    const dz = z - this.#z;
    const r = Math.hypot(dx, dz);
    const reach = this.#clearMm + this.#terrain.cellMm;
    const ux = r > 0 ? dx / r : 1;
    const uz = r > 0 ? dz / r : 0;
    return this.#corners(this.#x + ux * reach, this.#z + uz * reach);
  }
}
