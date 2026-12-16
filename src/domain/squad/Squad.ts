import type { StateHasher } from '../core/StateHasher';

/** Where a squad is sent: a place of the garden (mm), or the piece of food lying there. */
export interface SquadOrder {
  readonly x: number;
  readonly z: number;
  /** The circle around the place its ants keep to (mm). */
  readonly radiusMm: number;
  /** The piece of food it carries home, or null: it stays at the place and guards it. */
  readonly item: number | null;
  /** Ordered at night: it sets out at once, and does not rest until the morning. */
  readonly awake: boolean;
}

/** A squad as plain data. */
export interface SquadData extends SquadOrder {
  /** 1 … the most squads: its number, and its colour on the screen. */
  readonly slot: number;
  /** The ids of its ants; with none left it ends at the `SquadSystem`'s next look. */
  readonly ants: readonly number[];
  /** Bites and crops its ants took since its last order. */
  readonly loads: number;
}

/** One of the player's squads (MS-05b, ADR-0064): its ants, and where they are sent. */
export class Squad {
  readonly slot: number;
  readonly #ants: Set<number>;
  #order: SquadOrder;
  #loads: number;

  constructor({ slot, ants, loads, ...order }: SquadData) {
    this.slot = slot;
    this.#ants = new Set(ants);
    this.#order = order;
    this.#loads = loads;
  }

  get order(): SquadOrder {
    return this.#order;
  }

  get size(): number {
    return this.#ants.size;
  }

  get loads(): number {
    return this.#loads;
  }

  get ants(): Iterable<number> {
    return this.#ants;
  }

  /** A new target; what it has carried is counted from here. */
  send(order: SquadOrder): void {
    this.#order = order;
    this.#loads = 0;
  }

  /** One of its ants took a load. */
  took(): void {
    this.#loads++;
  }

  /** The night it was sent out in is over: it rests the next one. */
  nightOver(): void {
    if (this.#order.awake) this.#order = { ...this.#order, awake: false };
  }

  remove(antId: number): void {
    this.#ants.delete(antId);
  }

  data(): SquadData {
    return { slot: this.slot, ...this.#order, ants: [...this.#ants], loads: this.#loads };
  }

  hashInto(hasher: StateHasher): void {
    const { x, z, radiusMm, item, awake } = this.#order;
    hasher
      .uint32(this.slot)
      .float64(x)
      .float64(z)
      .float64(radiusMm)
      .float64(item ?? -1)
      .uint32(awake ? 1 : 0)
      .uint32(this.#loads)
      .uint32(this.#ants.size);
    for (const id of this.#ants) hasher.uint32(id);
  }
}
