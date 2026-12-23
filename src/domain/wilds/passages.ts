import { WILD_PLACES } from '@content/blueprints/wildPlaces';
import type { Trails } from '../trail/Trails';
import type { WildId, WildSite, Wilds } from './Wilds';

export const WILD_SITES: readonly WildSite[] = WILD_PLACES;

/** Which areas can be opened (M7-07): the ants know the passage, and a trail leads there. */
export class Passages {
  readonly #wilds: Wilds | null;
  readonly #trails: Trails | null;

  constructor(wilds: Wilds | null, trails: Trails | null) {
    this.#wilds = wilds;
    this.#trails = trails;
  }

  /** Whether a living trail leads to the passage of `id`. */
  trailTo(id: WildId): boolean {
    const site = WILD_SITES.find((place) => place.id === id);
    if (!site) return false;
    return (this.#trails?.leadingTo(site.passage.x, site.passage.z) ?? null) !== null;
  }

  has(id: WildId): boolean {
    return (this.#wilds?.found(id) ?? false) && this.trailTo(id);
  }
}
