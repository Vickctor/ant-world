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

  /** `depthVoxels`: the nest's height in voxels (y grows upwards, the surface at the top). */
  constructor(depthVoxels: number, reachVoxels: number) {
    this.#depthVoxels = depthVoxels;
    this.#reachVoxels = reachVoxels;
  }

  /** Whether the water running in reaches `zone`. */
  shallow(zone: Zone): boolean {
    return this.#depthVoxels - 1 - zone.y <= this.#reachVoxels;
  }

  /**
   * Where the young are carried: the deepest brood chamber the water does not reach, or
   * without one the deepest chamber of any purpose; NO_SITE without chambers.
   */
  target(zones: readonly Zone[]): number {
    let brood: Zone | null = null;
    let any: Zone | null = null;
    for (const zone of zones) {
      if (!any || zone.y < any.y) any = zone;
      const safe = keepsBrood(zone) && !this.shallow(zone);
      if (safe && (!brood || zone.y < brood.y)) brood = zone;
    }
    return (brood ?? any)?.id ?? NO_SITE;
  }

  /** Whether young lie in a chamber the water reaches, and could be carried deeper. */
  inReach(brood: Brood, zones: readonly Zone[]): boolean {
    for (let k = 0; k < brood.size; k++) {
      const zone = zones[brood.zoneAt(k)];
      if (zone && brood.countAt(k) > 0 && this.shallow(zone)) return true;
    }
    return false;
  }
}
