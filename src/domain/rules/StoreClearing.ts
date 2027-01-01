import type { StoreRoom } from '../colony/StoreRoom';
import { type BioMs, MS_PER_HOUR } from '../core/units';
import type { NestZones } from '../world/NestZones';
import type { LeavingFood, StoredFood, Zone } from '../world/Zone';
import type { Rule, RuleContext } from './Rule';

/** How fast the ants carry food from chamber to chamber (content/balance/needs.ts). */
export interface ClearingBalance {
  readonly mgPerWorkerBioHour: number;
  /** More of them than this get in each other's way. */
  readonly mostWorkers: number;
}

/** Less than this (mg) is rounding: it is gone. */
const CRUMB_MG = 1e-6;

/**
 * Food that a store chamber keeps no more is carried to the others (M8-25b, ADR-0181): as fast
 * as the colony has workers, and only while the others have room for it, so nothing is lost. The
 * stores are one ledger, so only the room moves; what the colony eats meanwhile helps as well.
 */
export class StoreClearing implements Rule {
  readonly id = 'storeClearing';
  readonly #zones: NestZones;
  readonly #room: StoreRoom;
  readonly #balance: ClearingBalance;

  constructor(zones: NestZones, room: StoreRoom, balance: ClearingBalance) {
    if (!(balance.mgPerWorkerBioHour > 0 && balance.mostWorkers > 0)) {
      throw new RangeError('Bad store clearing balance');
    }
    this.#zones = zones;
    this.#room = room;
    this.#balance = balance;
  }

  apply({ colony }: RuleContext, dtBio: BioMs): void {
    const { mgPerWorkerBioHour, mostWorkers } = this.#balance;
    const workers = Math.min(mostWorkers, colony.workers);
    let loadMg = (workers * mgPerWorkerBioHour * dtBio) / MS_PER_HOUR;
    for (const zone of this.#zones.list) {
      const { leaving } = zone;
      if (!leaving || !(loadMg > 0)) continue;
      loadMg -= this.#carry(zone, leaving, 'sugar', loadMg, colony.stores);
      loadMg -= this.#carry(zone, leaving, 'protein', loadMg, colony.stores);
      if (leaving.sugar === 0 && leaving.protein === 0) {
        this.#zones.setKeeps(zone.id, zone.keeps ?? 'mixed', leaving);
      }
    }
  }

  /** Carries up to `loadMg` of `food` out of `zone`; returns how much. */
  #carry(
    zone: Zone,
    leaving: LeavingFood,
    food: StoredFood,
    loadMg: number,
    stores: RuleContext['colony']['stores'],
  ): number {
    if (leaving[food] <= 0) return 0;
    // What was eaten of it meanwhile needs no carrying.
    leaving[food] = Math.min(leaving[food], this.#room.lyingIn(stores, zone, food));
    const mg = Math.min(leaving[food], loadMg, this.#room.roomFor(stores, food));
    leaving[food] = leaving[food] - mg <= CRUMB_MG ? 0 : leaving[food] - mg;
    return mg;
  }
}
