import { chamberMm3, keepsStores, type Zone, type ZoneScale } from '../world/Zone';
import type { Resource, Stores } from './Stores';

/** How much a store chamber holds (content/balance/needs.ts `STORE_ROOM`). */
export interface StoreRoomBalance {
  /** mg of each food a mm³ of store chamber holds; water is not kept there. */
  readonly mgPerMm3: Readonly<Record<'sugar' | 'protein', number>>;
  /** From this share of its room on, nobody sets off for more of a food. */
  readonly closedFrom: number;
  /** The founding chamber's share of its room the stores get (M3-04); the young get the rest. */
  readonly foundingShare?: number;
  /** The rare materials (mg) a mm³ of treasury holds (M5-05a); none without. */
  readonly materialMgPerMm3?: number;
}

/** A chamber is full from this share on: its last grains are rounding. */
const FULL_SHARE = 0.999;

/** What the food's room asks of the stores. */
export type StoreAmounts = Pick<Stores, 'amount'>;

/**
 * The store chambers' room (M3-02c, ADR-0056): sugar and protein each have their own, by the
 * chambers' size, so plenty of honeydew never keeps the insects out. It is a real limit: what
 * has no room is not put away. The stores are one ledger; the chambers fill in their order
 * from the entrance, and the ants carry to the nearest one with room.
 */
export class StoreRoom {
  readonly #zones: readonly Zone[];
  readonly #scale: ZoneScale;
  readonly #balance: StoreRoomBalance;
  readonly #entrance: { readonly x: number; readonly y: number };

  /** `zones`: the nest's zones by id, the same array as chambers are dug; `entrance` in voxels. */
  constructor(
    zones: readonly Zone[],
    scale: ZoneScale,
    balance: StoreRoomBalance,
    entrance: { readonly x: number; readonly y: number },
  ) {
    if (!(balance.mgPerMm3.sugar > 0 && balance.mgPerMm3.protein > 0 && balance.closedFrom <= 1)) {
      throw new RangeError('Bad store room balance');
    }
    this.#zones = zones;
    this.#scale = scale;
    this.#balance = balance;
    this.#entrance = entrance;
  }

  /** mg of `resource` the colony can keep; infinite for water and without a store chamber. */
  capacity(resource: Resource): number {
    if (resource === 'water') return Number.POSITIVE_INFINITY;
    let sum = 0;
    for (const zone of this.#zones) {
      if (keepsStores(zone)) sum += this.capacityOf(zone, resource);
    }
    return sum > 0 ? sum : Number.POSITIVE_INFINITY;
  }

  /** mg of `resource` store chamber `zone` holds. */
  capacityOf(zone: Zone, resource: 'sugar' | 'protein'): number {
    const share = zone.purpose === 'founding' ? (this.#balance.foundingShare ?? 1) : 1;
    return chamberMm3(zone, this.#scale) * share * this.#balance.mgPerMm3[resource];
  }

  /** mg of rare materials the treasuries hold (M5-05a): 0 without one. */
  treasuryCapacity(): number {
    let sum = 0;
    for (const zone of this.#zones) {
      if (zone.purpose === 'treasury') sum += chamberMm3(zone, this.#scale);
    }
    return sum * (this.#balance.materialMgPerMm3 ?? 0);
  }

  /** mg of `resource` that can still be put away. */
  roomFor(stores: StoreAmounts, resource: Resource): number {
    return Math.max(0, this.capacity(resource) - stores.amount(resource));
  }

  /** Nobody sets off for more of `resource`: what is on its way home fills the rest. */
  closed(stores: StoreAmounts, resource: Resource): boolean {
    return stores.amount(resource) >= this.capacity(resource) * this.#balance.closedFrom;
  }

  /** mg of `resource` lying in store chamber `zone`: the nearer ones fill first. */
  lyingIn(stores: StoreAmounts, zone: Zone, resource: 'sugar' | 'protein'): number {
    let before = 0;
    for (const other of this.#zones) {
      if (keepsStores(other) && this.#sooner(other, zone)) {
        before += this.capacityOf(other, resource);
      }
    }
    const left = stores.amount(resource) - before;
    return Math.max(0, Math.min(this.capacityOf(zone, resource), left));
  }

  /** The store chamber the next load goes to: the nearest with room for either food; or −1. */
  filling(stores: StoreAmounts): number {
    let best: Zone | null = null;
    for (const zone of this.#zones) {
      if (!keepsStores(zone) || (best && !this.#sooner(zone, best))) continue;
      const open =
        this.lyingIn(stores, zone, 'sugar') < this.capacityOf(zone, 'sugar') * FULL_SHARE ||
        this.lyingIn(stores, zone, 'protein') < this.capacityOf(zone, 'protein') * FULL_SHARE;
      if (open) best = zone;
    }
    return best?.id ?? -1;
  }

  /** Whether `a` is filled before `b`: nearer the entrance, or the older one. */
  #sooner(a: Zone, b: Zone): boolean {
    const da = this.#distance(a);
    const db = this.#distance(b);
    return da < db || (da === db && a.id < b.id);
  }

  #distance(zone: Zone): number {
    return Math.hypot(zone.x - this.#entrance.x, zone.y - this.#entrance.y);
  }
}
