import type { Hashable, StateHasher } from '../core/StateHasher';
import { type DoorRules, NestDoors } from '../nest/NestDoors';
import type { FoodItem } from '../world/FoodItem';
import type { BuildSite, BuildSites } from './BuildSite';
import { EarthRing } from './EarthRing';

export interface WorksRules {
  readonly rampart: {
    readonly pellets: number;
    readonly ringMm: number;
    readonly keepsOut: number;
  };
  readonly depots: {
    readonly most: number;
    readonly pellets: number;
    readonly ringMm: number;
    readonly clearMm: number;
    readonly reachMm: number;
    readonly gain: number;
    readonly capacityMg: number;
    readonly freshHours: number;
    readonly lastsHours: number;
  };
  readonly secondEntrance: DoorRules;
  readonly robbery: { readonly chancePerDay: number; readonly share: readonly [number, number] };
}

/** The earthworks as the save holds them (schema 73). */
export interface SavedWorks {
  /** The rampart's pellets; null: not asked for. */
  readonly rampart: number | null;
  readonly depots: readonly SavedDepot[];
  /** The last garden day robbers were drawn for; null: none yet. */
  readonly robbedDay: number | null;
  /** The second entrance's column of the nest's slice (schema 74, M8-04); null: none. */
  readonly secondEntrance: number | null;
}

export interface SavedDepot {
  readonly slot: number;
  readonly x: number;
  readonly z: number;
  readonly pellets: number;
}

/** A depot's slot, and its wall. */
export interface Depot {
  readonly slot: number;
  readonly ring: EarthRing;
}

/** The builders' keys: a trail's roof has its slot (1 … 3), these come after. */
const RAMPART_KEY = 10;
const DEPOT_KEY = 20;

/**
 * What the player had built of soil in the garden besides the roofs (M8-03, ADR-0147): the
 * rampart round the entrance and the depots. Built in this order: the rampart, then the depots.
 */
export class Earthworks implements Hashable, BuildSites {
  readonly rules: WorksRules;
  /** The nest's ways out: the entrance, and the second one once it is dug (M8-04). */
  readonly doors: NestDoors;
  readonly #entrance: { readonly x: number; readonly z: number };
  #rampart: EarthRing | null = null;
  readonly #depots: Depot[] = [];
  robbedDay: number | null;

  constructor(
    saved: SavedWorks | null,
    rules: WorksRules,
    entrance: { readonly x: number; readonly z: number },
  ) {
    this.rules = rules;
    this.#entrance = entrance;
    this.doors = new NestDoors(rules.secondEntrance, entrance, saved?.secondEntrance ?? null);
    this.robbedDay = saved?.robbedDay ?? null;
    if (saved && saved.rampart !== null) this.buildRampart(saved.rampart);
    for (const { slot, x, z, pellets } of saved?.depots ?? []) this.place(slot, x, z, pellets);
  }

  /** Whether the player had anything built: a game without hashes as before. */
  get stirred(): boolean {
    if (this.#rampart !== null || this.#depots.length > 0) return true;
    return this.robbedDay !== null || this.doors.second !== null;
  }

  get rampart(): EarthRing | null {
    return this.#rampart;
  }

  get depots(): readonly Depot[] {
    return this.#depots;
  }

  /**
   * The share of the rain running in the rampart keeps out: only the entrance's, so with a
   * second one half as much of all of it.
   */
  get keepsOut(): number {
    const { rampart } = this.rules;
    return ((this.#rampart?.share ?? 0) * rampart.keepsOut) / this.doors.list.length;
  }

  buildRampart(pellets = 0): void {
    const at = { key: RAMPART_KEY, x: this.#entrance.x, z: this.#entrance.z };
    this.#rampart = new EarthRing(at, this.rules.rampart, pellets, (events) =>
      events.emit({ type: 'RampartBuilt' }),
    );
  }

  depot(slot: number): Depot | null {
    for (const depot of this.#depots) if (depot.slot === slot) return depot;
    return null;
  }

  /** The lowest slot without a depot, or null. */
  freeSlot(): number | null {
    for (let slot = 1; slot <= this.rules.depots.most; slot++) if (!this.depot(slot)) return slot;
    return null;
  }

  place(slot: number, x: number, z: number, pellets = 0): void {
    const ring = new EarthRing(
      { key: DEPOT_KEY + slot, x, z },
      this.rules.depots,
      pellets,
      (events) => events.emit({ type: 'DepotBuilt', slot }),
    );
    this.#depots.push({ slot, ring });
    this.#depots.sort((a, b) => a.slot - b.slot);
  }

  remove(slot: number): void {
    const at = this.#depots.findIndex((depot) => depot.slot === slot);
    if (at >= 0) this.#depots.splice(at, 1);
  }

  /** The standing depot the haulers of `food` go to: near it, and much nearer than home. */
  depotFor(food: Pick<FoodItem, 'x' | 'z'>): Depot | null {
    const { reachMm, gain } = this.rules.depots;
    const home = this.doors.awayMm(food.x, food.z);
    let best: Depot | null = null;
    let nearest = Math.min(reachMm, home / gain);
    for (const depot of this.#depots) {
      if (!depot.ring.done) continue;
      const away = Math.hypot(food.x - depot.ring.x, food.z - depot.ring.z);
      if (away > nearest) continue;
      nearest = away;
      best = depot;
    }
    return best;
  }

  next(): BuildSite | null {
    if (this.#rampart && !this.#rampart.done) return this.#rampart;
    for (const { ring } of this.#depots) if (!ring.done) return ring;
    return null;
  }

  byKey(key: number): BuildSite | null {
    return key === RAMPART_KEY ? this.#rampart : (this.depot(key - DEPOT_KEY)?.ring ?? null);
  }

  data(): SavedWorks {
    return {
      rampart: this.#rampart?.pellets ?? null,
      depots: this.#depots.map(({ slot, ring }) => ({
        ...{ slot, x: ring.x, z: ring.z },
        pellets: ring.pellets,
      })),
      robbedDay: this.robbedDay,
      secondEntrance: this.doors.second?.xVoxel ?? null,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.#rampart?.pellets ?? -1).float64(this.robbedDay ?? -1);
    for (const { slot, ring } of this.#depots) {
      hasher.uint32(slot).float64(ring.x).float64(ring.z).float64(ring.pellets);
    }
    if (this.doors.second) hasher.uint32(this.doors.second.xVoxel);
  }
}

/** Every kind of earthworks for the builders, one kind after the other. */
export class AllSites implements BuildSites {
  readonly #kinds: readonly BuildSites[];

  constructor(kinds: readonly BuildSites[]) {
    this.#kinds = kinds;
  }

  next(): BuildSite | null {
    for (const kind of this.#kinds) {
      const site = kind.next();
      if (site) return site;
    }
    return null;
  }

  byKey(key: number): BuildSite | null {
    for (const kind of this.#kinds) {
      const site = kind.byKey(key);
      if (site) return site;
    }
    return null;
  }
}
