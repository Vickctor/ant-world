import {
  chamberMm3,
  keepsStores,
  type LeavingFood,
  type StoredFood,
  type StoreKeeps,
  type Zone,
  type ZoneScale,
} from '../world/Zone';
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

/** What a chamber keeps; `none`: it is being made into something else (M8-23). */
type Keeps = StoreKeeps | 'none';

const keepsOf = (zone: Zone): Keeps => (zone.turning ? 'none' : (zone.keeps ?? 'mixed'));

/** How many of its two halves a chamber that keeps `keeps` has for `food`. */
function halvesOf(keeps: Keeps, food: StoredFood): number {
  if (keeps === 'mixed') return 1;
  return keeps === food ? 2 : 0;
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
 *
 * A chamber has a half for each food. Where the player has it keep only one (M8-25b), that one
 * gets both halves; what is in the way of it is carried out first, and takes its room until then
 * (`Zone.leaving`), so no change ever takes food from the colony.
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
    let chambers = 0;
    for (const zone of this.#zones) {
      if (!keepsStores(zone)) continue;
      sum += this.capacityOf(zone, resource);
      chambers++;
    }
    return chambers > 0 ? sum : Number.POSITIVE_INFINITY;
  }

  /** mg of `resource` store chamber `zone` holds: its own, and what is still to leave it. */
  capacityOf(zone: Zone, resource: StoredFood): number {
    return this.#keptRoom(zone, resource) + (zone.leaving?.[resource] ?? 0);
  }

  /** mg of `resource` half of store chamber `zone` holds: what a mixed one keeps of it. */
  halfOf(zone: Zone, resource: StoredFood): number {
    const share = zone.purpose === 'founding' ? (this.#balance.foundingShare ?? 1) : 1;
    return chamberMm3(zone, this.#scale) * share * this.#balance.mgPerMm3[resource];
  }

  /** mg of `resource` chamber `zone` keeps, beside what is still to leave it. */
  #keptRoom(zone: Zone, resource: StoredFood): number {
    const other = resource === 'sugar' ? 'protein' : 'sugar';
    const inTheWay = zone.leaving ? zone.leaving[other] / this.halfOf(zone, other) : 0;
    const halves = halvesOf(keepsOf(zone), resource);
    return this.halfOf(zone, resource) * Math.max(0, halves - inTheWay);
  }

  /** What has to leave chamber `zone` for it to keep only `keeps`; `none`: all there is. */
  leavingFor(stores: StoreAmounts, zone: Zone, keeps: Keeps): LeavingFood {
    const over = (food: StoredFood) => {
      const keptMg = this.halfOf(zone, food) * halvesOf(keeps, food);
      return Math.max(0, this.lyingIn(stores, zone, food) - keptMg);
    };
    return { sugar: over('sugar'), protein: over('protein') };
  }

  /** Whether `zone` is the only chamber that keeps `resource`. */
  onlyOne(zone: Zone, resource: StoredFood): boolean {
    for (const other of this.#zones) {
      if (other.id === zone.id || !keepsStores(other)) continue;
      if (halvesOf(keepsOf(other), resource) > 0) return false;
    }
    return halvesOf(keepsOf(zone), resource) > 0;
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
  lyingIn(stores: StoreAmounts, zone: Zone, resource: StoredFood): number {
    // What is to be carried out lies where it is, before anything the chambers keep.
    let before = 0;
    for (const other of this.#zones) {
      if (!keepsStores(other) || other.id === zone.id) continue;
      if (this.#sooner(other, zone)) before += this.capacityOf(other, resource);
      else before += other.leaving?.[resource] ?? 0;
    }
    const left = stores.amount(resource) - before;
    return Math.max(0, Math.min(this.capacityOf(zone, resource), left));
  }

  /**
   * The store chamber the next load goes to, or −1: the nearest with room for either food; one
   * that keeps a single food takes only loads of that (`load`; null: neither food, as waste).
   */
  filling(stores: StoreAmounts, load: StoredFood | null = null): number {
    let best: Zone | null = null;
    for (const zone of this.#zones) {
      if (!keepsStores(zone) || (best && !this.#sooner(zone, best))) continue;
      const keeps = keepsOf(zone);
      if (load !== null && halvesOf(keeps, load) === 0) continue;
      const open =
        this.#open(stores, zone, keeps, 'sugar') || this.#open(stores, zone, keeps, 'protein');
      if (open) best = zone;
    }
    return best?.id ?? -1;
  }

  #open(stores: StoreAmounts, zone: Zone, keeps: Keeps, food: StoredFood): boolean {
    if (halvesOf(keeps, food) === 0) return false;
    return this.lyingIn(stores, zone, food) < this.capacityOf(zone, food) * FULL_SHARE;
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
