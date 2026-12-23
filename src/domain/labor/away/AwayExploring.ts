import { mix32 } from '../../core/hash';
import type { ColonyProjects } from '../../projects/ColonyProjects';
import type { ForestRegions } from '../../world/ForestRegions';
import type { BrainBalance } from '../brain/BrainContext';
import { scoutReachMm } from '../brain/Scouting';
import type { Spot } from './AwayStep';

/** How the scouts come to know the 20 m forest while the colony is away (M7-02c2b). */
export interface ExploringBalance {
  /** The mean search (ms × √scouts) a region next to the fine forest takes… */
  readonly nearMs: number;
  /** …and farther out the mean × (1 + (d / farMm)^farPower) (d: from the entrance, mm). */
  readonly farMm: number;
  readonly farPower: number;
  /** How far the scouts go, as live (`LABOR_BALANCE.scout.reach`). */
  readonly reach: BrainBalance['scout']['reach'];
}

/** The colony the scouts go out from. */
export interface ExploringColony {
  readonly workers: number;
  readonly projects: ColonyProjects;
}

const UINT32 = 2 ** 32;
/** Keeps the regions' luck apart from the food's and the plants'. */
const REGION_SALT = 0x5bd1e995;

/**
 * Exploring while the colony is away (M7-02c2b, ADR-0098): every region beyond the fine forest
 * and within the scouts' reach gathers their search (time × √scouts), as `AwayDiscovery` does
 * for food, and becomes known when it reaches its own need: the mean for its distance from the
 * entrance, times its luck (an exponential draw from its index, the same in every catch-up).
 * Near regions come first, and more scouts know more of the forest sooner. The search is the
 * catch-up's own: it starts afresh with every catch-up.
 */
export class AwayExploring {
  readonly #balance: ExploringBalance;
  readonly #entrance: Spot;
  readonly #middle = new Float64Array(2);
  #effort: Float64Array | null = null;

  constructor(balance: ExploringBalance, entrance: Spot) {
    this.#balance = balance;
    this.#entrance = entrance;
  }

  /** Starts afresh (a new catch-up). */
  reset(): void {
    this.#effort?.fill(0);
  }

  /** `scouts` searched for `dtMs`: the regions they came to know. Returns how many. */
  explore(
    regions: ForestRegions | null,
    scouts: number,
    dtMs: number,
    colony: ExploringColony,
  ): number {
    if (!regions || !(scouts > 0) || !(dtMs > 0)) return 0;
    const total = regions.side * regions.side;
    if (this.#effort?.length !== total) this.#effort = new Float64Array(total);
    const gained = dtMs * Math.sqrt(scouts) * colony.projects.skills.farOut;
    const reach = scoutReachMm(colony.workers, this.#balance.reach, colony.projects);
    const { x, z } = this.#entrance;
    const lastRow = this.#line(regions, z + reach);
    const lastCol = this.#line(regions, x + reach);
    let found = 0;
    for (let row = this.#line(regions, z - reach); row <= lastRow; row++) {
      for (let col = this.#line(regions, x - reach); col <= lastCol; col++) {
        if (this.#search(regions, col + row * regions.side, gained, reach)) found++;
      }
    }
    return found;
  }

  /** The row or column (within the forest) the coordinate `v` (mm) falls in. */
  #line(regions: ForestRegions, v: number): number {
    const at = Math.floor(v / regions.regionMm + regions.side / 2);
    return Math.max(0, Math.min(regions.side - 1, at));
  }

  /** Region `k` gets `gained` search if within `reach`; true when that made it known. */
  #search(regions: ForestRegions, k: number, gained: number, reach: number): boolean {
    const effort = this.#effort;
    if (!effort || regions.explored(k)) return false;
    const d = this.#distance(regions, k);
    if (d > reach) return false;
    const sum = (effort[k] ?? 0) + gained;
    effort[k] = sum;
    if (sum < this.#need(d, k)) return false;
    regions.explore(k);
    return true;
  }

  /** How far region `k`'s middle lies from the entrance (mm). */
  #distance(regions: ForestRegions, k: number): number {
    regions.middle(k, this.#middle);
    return Math.hypot(
      (this.#middle[0] ?? 0) - this.#entrance.x,
      (this.#middle[1] ?? 0) - this.#entrance.z,
    );
  }

  /** The search region `k`, `d` from the entrance, needs: the mean, times its luck. */
  #need(d: number, k: number): number {
    const b = this.#balance;
    const mean = b.nearMs * (1 + (d / b.farMm) ** b.farPower);
    return mean * -Math.log((mix32(k ^ REGION_SALT) + 0.5) / UINT32);
  }
}
