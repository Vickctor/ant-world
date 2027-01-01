import { chamberMm3, keepsBrood, type Zone, type ZoneScale } from '../world/Zone';
import type { Brood } from './Brood';
import { MAX_BROOD_ZONES, NO_SITE } from './broodData';

/** How much room the young take (content/balance/brood.ts `room`). */
export interface BroodRoomBalance {
  /** Brood chamber per young ant, of any stage (mm³). */
  readonly mm3PerYoung: number;
  /** The queen lays fully until the brood chambers are this full… */
  readonly crowdedFrom: number;
  /** …and the nurses bring more young into a chamber only below this. */
  readonly takesUntil: number;
  /** The founding chamber's share of its room the young get (M3-04); the stores get the rest. */
  readonly foundingShare?: number;
}

/**
 * The brood chambers' room (M3-02c, ADR-0056): each holds as many young as its size gives. A
 * stage lies in its own chamber (`BroodSiting`) while that has room; the young it has no room
 * for go to the nearest brood chamber that has, and come back when it frees up. Full chambers
 * slow the queen's laying. Live and away ask here alike which young to carry, and where.
 */
export class BroodChambers {
  readonly #zones: readonly Zone[];
  readonly #scale: ZoneScale;
  readonly #balance: BroodRoomBalance;
  readonly #roomy: () => number;
  /** Young in each chamber, counted anew for every question. */
  readonly #lying = new Float64Array(MAX_BROOD_ZONES);
  /** The last `next`: where its young go, and how many at most. */
  to = NO_SITE;
  atMost = 0;

  /**
   * `zones`: the nest's zones by id, the same array as chambers are dug. `roomy`: how many
   * times the room a chamber gives (M5-04, roomier chambers).
   */
  constructor(
    zones: readonly Zone[],
    scale: ZoneScale,
    balance: BroodRoomBalance,
    roomy: () => number = () => 1,
  ) {
    if (!(balance.mm3PerYoung > 0) || !(balance.crowdedFrom < 1) || !(balance.takesUntil <= 1)) {
      throw new RangeError('Bad brood room balance');
    }
    this.#zones = zones;
    this.#scale = scale;
    this.#balance = balance;
    this.#roomy = roomy;
  }

  /** Chambers without a limit (the measurement scene, tests): every stage lies in its own. */
  static unlimited(): BroodChambers {
    const scale = { voxelMm: 1, depthVoxels: 1 };
    return new BroodChambers([], scale, { mm3PerYoung: 1, crowdedFrom: 0, takesUntil: 1 });
  }

  /** How many young chamber `zone` holds; without known chambers, any number. */
  capacityOf(zone: number): number {
    const chamber = this.#zones[zone];
    if (!chamber) return Number.POSITIVE_INFINITY;
    // It is being made into something else (M8-23): the young in it are all too many.
    if (chamber.turning) return 0;
    const share = chamber.purpose === 'founding' ? (this.#balance.foundingShare ?? 1) : 1;
    const mm3 = chamberMm3(chamber, this.#scale) * share * this.#roomy();
    return Math.floor(mm3 / this.#balance.mm3PerYoung);
  }

  /** Whether chamber `zone` is one for the young; without known chambers, any is. */
  keeps(zone: number): boolean {
    const chamber = this.#zones[zone];
    return !chamber || keepsBrood(chamber);
  }

  /** How many young all the brood chambers hold; infinite where the nest has none. */
  get capacity(): number {
    let sum = 0;
    for (const zone of this.#zones) if (keepsBrood(zone)) sum += this.capacityOf(zone.id);
    return sum > 0 ? sum : Number.POSITIVE_INFINITY;
  }

  /** How full the brood chambers are together: 1 full, more when overfull. */
  fill(brood: Pick<Brood, 'total'>): number {
    return brood.total / this.capacity;
  }

  /** The queen's laying by the room for young: 1 until they get crowded, 0 when full. */
  layingFactor(brood: Pick<Brood, 'total'>): number {
    const { crowdedFrom } = this.#balance;
    return Math.min(1, Math.max(0, (1 - this.fill(brood)) / (1 - crowdedFrom)));
  }

  /**
   * The oldest cohort the nurses should carry next, or −1; `to` tells where, and `atMost` how
   * many of it: never more than fit there, nor more than its own chamber has too many. With
   * `from`, only young lying in that chamber.
   */
  next(brood: Brood, from = NO_SITE): number {
    this.#count(brood);
    for (let k = 0; k < brood.size; k++) {
      if (from !== NO_SITE && brood.zoneAt(k) !== from) continue;
      const site = brood.siteOf(brood.stageAt(k));
      if (site === NO_SITE) continue;
      const zone = brood.zoneAt(k);
      const to = this.#placeFor(zone, site);
      if (to === NO_SITE) continue;
      this.to = to;
      this.atMost = this.#load(zone, to, zone !== site && to === site);
      return k;
    }
    return -1;
  }

  /** Where young of chamber `zone` that belong in `site` should go now; NO_SITE: they stay. */
  #placeFor(zone: number, site: number): number {
    if (zone !== site && this.#takes(site)) return site;
    return this.#over(zone) > 0 ? this.#nearest(site, zone) : NO_SITE;
  }

  /** How many may go from `zone` to `to`: all that fit (`home`), or only those too many. */
  #load(zone: number, to: number, home: boolean): number {
    const space = Math.max(1, Math.floor(this.capacityOf(to) - (this.#lying[to] ?? 0)));
    return home ? space : Math.min(space, this.#over(zone));
  }

  #over(zone: number): number {
    return Math.max(0, Math.ceil((this.#lying[zone] ?? 0) - this.capacityOf(zone)));
  }

  #takes(zone: number): boolean {
    return (this.#lying[zone] ?? 0) < this.capacityOf(zone) * this.#balance.takesUntil;
  }

  /** The brood chamber nearest to `site` that takes more young, but not `from`. */
  #nearest(site: number, from: number): number {
    const home = this.#zones[site];
    let best = NO_SITE;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const zone of this.#zones) {
      if (!keepsBrood(zone) || zone.id === from || !this.#takes(zone.id)) continue;
      const distance = home ? Math.hypot(zone.x - home.x, zone.y - home.y) : zone.id;
      if (distance < bestDistance) {
        best = zone.id;
        bestDistance = distance;
      }
    }
    return best;
  }

  #count(brood: Brood): void {
    this.#lying.fill(0);
    for (let k = 0; k < brood.size; k++) {
      const zone = brood.zoneAt(k);
      this.#lying[zone] = (this.#lying[zone] ?? 0) + brood.countAt(k);
    }
  }
}
