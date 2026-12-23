import type { StateHasher } from '../core/StateHasher';

/** What a squad's ants took of each nutrient since its last order (mg; schema 50, M5-02g). */
export interface Carried {
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly waterMg: number;
}

export const NOTHING_CARRIED: Carried = { sugarMg: 0, proteinMg: 0, waterMg: 0 } as const;

/** Where a squad is sent: a place of the garden (mm), or the piece of food lying there. */
export interface SquadOrder {
  readonly x: number;
  readonly z: number;
  /** The circle around the place its ants keep to (mm). */
  readonly radiusMm: number;
  /** The piece of food it carries home, or null: it stays at the place and guards it. */
  readonly item: number | null;
  /** The living insect it hunts (MS-09), or null; its place then follows the insect. */
  readonly prey: number | null;
  /** Ordered at night: it sets out at once, and does not rest until the morning. */
  readonly awake: boolean;
}

/** How a squad's hunt is going (MS-09). */
export interface Pursuit {
  /** Its ants when it was sent: it gives up when too many of them are lost. */
  readonly sent: number;
  /** It has gathered and sets on the insect. */
  readonly attacking: boolean;
  /** How long the first of it have waited by the insect for the others (ms). */
  readonly waitedMs: number;
}

/** A squad as plain data. */
export interface SquadData extends SquadOrder, Pursuit {
  /** 1 … the most squads: its number, and its colour on the screen. */
  readonly slot: number;
  /** The ids of its ants; with none left it ends at the `SquadSystem`'s next look. */
  readonly ants: readonly number[];
  /** Bites and crops its ants took since its last order. */
  readonly loads: number;
  readonly carried: Carried;
  /** The favourite at its head (M10-04, schema 64), one of its ants; null for none. */
  readonly leader: number | null;
}

/** One of the player's squads (MS-05b, ADR-0064): its ants, and where they are sent. */
export class Squad {
  readonly slot: number;
  readonly #ants: Set<number>;
  #order: SquadOrder;
  #loads: number;
  /** What it carried, kept as numbers: a bite adds to them without making anything. */
  readonly #carried = new Float64Array(3);
  #sent: number;
  attacking: boolean;
  waitedMs: number;
  leader: number | null;

  constructor({
    slot,
    ants,
    loads,
    carried,
    sent,
    attacking,
    waitedMs,
    leader,
    ...order
  }: SquadData) {
    this.leader = leader;
    this.slot = slot;
    this.#ants = new Set(ants);
    this.#order = order;
    this.#loads = loads;
    this.#carried[0] = carried.sugarMg;
    this.#carried[1] = carried.proteinMg;
    this.#carried[2] = carried.waterMg;
    this.#sent = sent;
    this.attacking = attacking;
    this.waitedMs = waitedMs;
  }

  /** Its ants when it got its last order. */
  get sent(): number {
    return this.#sent;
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

  get carried(): Carried {
    const [sugarMg = 0, proteinMg = 0, waterMg = 0] = this.#carried;
    return { sugarMg, proteinMg, waterMg };
  }

  get ants(): Iterable<number> {
    return this.#ants;
  }

  /** A new target; what it has carried is counted from here. */
  send(order: SquadOrder): void {
    this.#order = order;
    this.#loads = 0;
    this.#carried.fill(0);
    this.#sent = this.#ants.size;
    this.attacking = false;
    this.waitedMs = 0;
  }

  /** The insect it hunts has moved to (x, z). */
  follow(x: number, z: number): void {
    this.#order = { ...this.#order, x, z };
  }

  /** One of its ants took a load of so much of each nutrient (mg). */
  took(load: Carried): void {
    this.#loads++;
    this.#carried[0] = (this.#carried[0] ?? 0) + load.sugarMg;
    this.#carried[1] = (this.#carried[1] ?? 0) + load.proteinMg;
    this.#carried[2] = (this.#carried[2] ?? 0) + load.waterMg;
  }

  /** The night it was sent out in is over: it rests the next one. */
  nightOver(): void {
    if (this.#order.awake) this.#order = { ...this.#order, awake: false };
  }

  /** One more ant, for a guard post's watch (MS-10). */
  add(antId: number): void {
    this.#ants.add(antId);
    this.#sent++;
  }

  /** An ant leaves for elsewhere: it is not lost. */
  leave(antId: number): void {
    if (!this.#ants.delete(antId)) return;
    this.#sent--;
    this.#unhead(antId);
  }

  remove(antId: number): void {
    if (this.#ants.delete(antId)) this.#unhead(antId);
  }

  #unhead(antId: number): void {
    if (this.leader === antId) this.leader = null;
  }

  data(): SquadData {
    const { attacking, waitedMs } = this;
    const pursuit: Pursuit = { sent: this.#sent, attacking, waitedMs };
    return {
      slot: this.slot,
      ...this.#order,
      ...pursuit,
      ants: [...this.#ants],
      loads: this.#loads,
      carried: this.carried,
      leader: this.leader,
    };
  }

  hashInto(hasher: StateHasher): void {
    const { x, z, radiusMm, item, prey, awake } = this.#order;
    hasher
      .uint32(this.slot)
      .float64(x)
      .float64(z)
      .float64(radiusMm)
      .float64(item ?? -1)
      .float64(prey ?? -1)
      .uint32(this.#sent)
      .bool(this.attacking)
      .float64(this.waitedMs)
      .uint32(awake ? 1 : 0)
      .uint32(this.#loads)
      .float64(this.#carried[0] ?? 0)
      .float64(this.#carried[1] ?? 0)
      .float64(this.#carried[2] ?? 0)
      .uint32(this.#ants.size);
    // Only with a leader, so a squad without one hashes as before there were leaders.
    if (this.leader !== null) hasher.uint32(this.leader);
    for (const id of this.#ants) hasher.uint32(id);
  }
}
