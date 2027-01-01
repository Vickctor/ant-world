import type { Brood } from '../colony/Brood';
import { NO_SITE } from '../colony/Brood';
import { keepsBrood, type Zone } from '../world/Zone';

/**
 * How deep the rain running in at the open entrance reaches (MS-07, ADR-0073), for the rescue
 * of the young (MS-07b): a chamber whose middle lies no deeper than `reachVoxels` under the
 * surface soaks, as `MoistureRules` has it.
 */
export class RescueDepth {
  readonly #depthVoxels: number;
  readonly #reachVoxels: number;
  readonly #burstVoxels: number;

  /** `depthVoxels`: the nest's height in voxels (y grows upwards, the surface at the top). */
  constructor(depthVoxels: number, reachVoxels: number, burstVoxels = reachVoxels) {
    this.#depthVoxels = depthVoxels;
    this.#reachVoxels = reachVoxels;
    this.#burstVoxels = burstVoxels;
  }

  /** Whether the water running in reaches `zone`; `burst`: a cloudburst's (M5-03a). */
  shallow(zone: Zone, burst = false): boolean {
    const reach = burst ? this.#burstVoxels : this.#reachVoxels;
    return this.#depthVoxels - 1 - zone.y <= reach;
  }

  /**
   * Where the young are carried: the deepest brood chamber the water does not reach, or
   * without one the deepest chamber of any purpose; NO_SITE without chambers.
   */
  target(zones: readonly Zone[], burst = false): number {
    let brood: Zone | null = null;
    let any: Zone | null = null;
    for (const zone of zones) {
      // One being made into something else is being emptied (M8-23).
      if (zone.turning) continue;
      // Nor are the young laid among the waste (M8-24).
      if (zone.purpose === 'waste') continue;
      if (!any || zone.y < any.y) any = zone;
      const safe = keepsBrood(zone) && !this.shallow(zone, burst);
      if (safe && (!brood || zone.y < brood.y)) brood = zone;
    }
    return (brood ?? any)?.id ?? NO_SITE;
  }

  /** Whether young lie in a chamber the water reaches, and could be carried deeper. */
  inReach(brood: Brood, zones: readonly Zone[], burst = false): boolean {
    for (let k = 0; k < brood.size; k++) {
      const zone = zones[brood.zoneAt(k)];
      if (zone && brood.countAt(k) > 0 && this.shallow(zone, burst)) return true;
    }
    return false;
  }
}
