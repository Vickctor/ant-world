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
  /** How far from a hole its soil may lie (mm). */
  readonly reachMm: number;
}

/**
 * The crater-like mound around the nest entrance (M3-01b, ADR-0054): a pellet dropped at
 * (x, z) raises the four samples around it by its volume, split by how near they are, then
 * the soil settles to the angle of repose (`GranularSettler`). The samples around the hole
 * get none, so the entrance stays open. The volume is kept exactly, up to float rounding.
 */
export class EntranceMound {
  readonly #terrain: SurfaceTerrain;
  /** The holes' middles: the entrance's, and the second one's (M8-04). */
  readonly #holes: { readonly x: number; readonly z: number }[] = [];
  readonly #clearMm: number;
  readonly #reachMm: number;
  readonly #blocked: Uint8Array;
  readonly #settler: GranularSettler;
  readonly #corner = new Int32Array(4);
  readonly #weight = new Float64Array(4);
  /** The samples the mound can lie on, and what the last look at them found. */
  #near = new Int32Array(0);
  #lookedAt = -1;
  #top = -1;
  #stock = 0;

  constructor(
    terrain: SurfaceTerrain,
    entrance: { readonly x: number; readonly z: number },
    rules: MoundRules,
  ) {
    this.#terrain = terrain;
    this.#clearMm = rules.clearRadiusMm;
    const side = terrain.side;
    this.#blocked = new Uint8Array(side * side);
    this.#reachMm = rules.reachMm;
    this.openHole(entrance.x, entrance.z);
    this.#settler = new GranularSettler(side * side, rules.reposeSlope, rules.settleSteps);
  }

  /**
   * No more soil falls into the hole at (x, z): the entrance's, or a second one's (M8-04). What
   * is dropped round it is the mound's too.
   */
  openHole(x: number, z: number): void {
    this.#holes.push({ x, z });
    const { side, halfMm, cellMm } = this.#terrain;
    const near = new Set(this.#near);
    for (let k = 0; k < this.#blocked.length; k++) {
      const dx = -halfMm + (k % side) * cellMm - x;
      const dz = -halfMm + Math.floor(k / side) * cellMm - z;
      const away = Math.hypot(dx, dz);
      if (away < this.#clearMm) this.#blocked[k] = 1;
      if (away <= this.#reachMm) near.add(k);
    }
    // In the samples' order, whichever hole came first: a loaded game looks them over alike.
    this.#near = Int32Array.from(near).sort();
    this.#lookedAt = -1;
  }

  /** The loose soil lying on it now (mm³): what the builders may take (M8-02). */
  get stockMm3(): number {
    this.#look();
    return this.#stock;
  }

  /**
   * Takes `mm3` of soil off its top (M8-02); false, and nothing taken, when there is not that
   * much. Only soil carried out goes, never the garden's own ground.
   */
  take(mm3: number): boolean {
    const terrain = this.#terrain;
    if (!terrain.raised || !(mm3 > 0) || this.stockMm3 < mm3) return false;
    let left = mm3 / (terrain.cellMm * terrain.cellMm);
    while (left > 1e-9) {
      this.#look();
      const taken = this.#top < 0 ? 0 : terrain.lower(this.#top, left);
      if (!(taken > 0)) return false;
      left -= taken;
    }
    return true;
  }

  /** Looks the ground round the holes over: how much soil lies there, and where the most. */
  #look(): void {
    const raise = this.#terrain.raised;
    if (!raise || raise.version === this.#lookedAt) return;
    this.#lookedAt = raise.version;
    this.#top = -1;
    let sum = 0;
    let highest = 0;
    for (let n = 0; n < this.#near.length; n++) {
      const k = this.#near[n] ?? 0;
      const mm = raise.heights[k] ?? 0;
      sum += mm;
      if (mm <= highest) continue;
      highest = mm;
      this.#top = k;
    }
    this.#stock = sum * this.#terrain.cellMm * this.#terrain.cellMm;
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
    const hole = this.#nearestHole(x, z);
    const dx = x - hole.x;
    const dz = z - hole.z;
    const r = Math.hypot(dx, dz);
    const reach = this.#clearMm + this.#terrain.cellMm;
    const ux = r > 0 ? dx / r : 1;
    const uz = r > 0 ? dz / r : 0;
    return this.#corners(hole.x + ux * reach, hole.z + uz * reach);
  }

  #nearestHole(x: number, z: number): { readonly x: number; readonly z: number } {
    let best = this.#holes[0] ?? { x, z };
    for (const hole of this.#holes) {
      if (Math.hypot(x - hole.x, z - hole.z) < Math.hypot(x - best.x, z - best.z)) best = hole;
    }
    return best;
  }
}
