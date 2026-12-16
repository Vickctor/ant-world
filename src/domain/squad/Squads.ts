import type { Hashable, StateHasher } from '../core/StateHasher';
import { Squad, type SquadData, type SquadOrder } from './Squad';

export const SQUAD_END_REASONS = ['done', 'disbanded', 'lost'] as const;
/**
 * Why a squad is no more: the food it was sent for is all taken (or gone), the player disbanded
 * it, or none of its ants is left.
 */
export type SquadEndReason = (typeof SQUAD_END_REASONS)[number];

/** An ant hurt in a hunt where nobody dies (MS-09): it rests in the nest until `until`. */
export interface HurtAnt {
  readonly ant: number;
  /** Garden time (ms). */
  readonly until: number;
}

/**
 * The player's squads (MS-05b, ADR-0064): free ants kept together and sent about the garden.
 * Its ants leave the colony's split alone: they are named here, the split's works are done by
 * the others, and the brain sends them where the squad goes before anything else. Asked on the
 * tick path (`of`, `has`); allocates nothing there.
 */
export class Squads implements Hashable {
  /** In the order of their slots. */
  readonly #list: Squad[] = [];
  readonly #byAnt = new Map<number, Squad>();
  /** The hurt ants (MS-09), by when they are well again: in no squad, but not free either. */
  readonly #hurt = new Map<number, number>();
  #version = 0;
  /**
   * The weather, the midday rest or a note keeps the ants in now: the squads rest in the nest.
   * Told by the `NpcSystem`, for queries; not part of the state.
   */
  sheltering = false;

  constructor(saved: readonly SquadData[], hurt: readonly HurtAnt[] = []) {
    for (const data of saved) this.form(data);
    for (const { ant, until } of hurt) this.hurt(ant, until);
    this.#version = 0;
  }

  /** Grows when a squad is formed, sent elsewhere or ends, and when it loses an ant. */
  get version(): number {
    return this.#version;
  }

  get list(): readonly Squad[] {
    return this.#list;
  }

  /** The ants in all squads, and the hurt ones resting in the nest: none of them is free. */
  get size(): number {
    return this.#byAnt.size + this.#hurt.size;
  }

  /** The hurt ants resting in the nest (MS-09). */
  get resting(): number {
    return this.#hurt.size;
  }

  /** Whether ant `antId` is in a squad, or rests hurt: it does no work of the colony's. */
  has(antId: number): boolean {
    return this.#byAnt.has(antId) || this.#hurt.has(antId);
  }

  /** Whether ant `antId` rests hurt, or frightened by the spider (MS-11). */
  isHurt(antId: number): boolean {
    return this.#hurt.has(antId);
  }

  /** The squad ant `antId` is in. */
  of(antId: number): Squad | null {
    return this.#byAnt.get(antId) ?? null;
  }

  bySlot(slot: number): Squad | null {
    for (const squad of this.#list) if (squad.slot === slot) return squad;
    return null;
  }

  /** The lowest of the slots 1 … `most` without a squad, or null. */
  freeSlot(most: number): number | null {
    for (let slot = 1; slot <= most; slot++) if (!this.bySlot(slot)) return slot;
    return null;
  }

  /** Whether a squad was sent for this piece of food. */
  wants(itemId: number): boolean {
    for (const squad of this.#list) if (squad.order.item === itemId) return true;
    return false;
  }

  form(data: SquadData): void {
    if (this.bySlot(data.slot)) throw new RangeError(`Squad ${data.slot} is there already`);
    for (const id of data.ants) {
      if (this.has(id)) throw new RangeError(`Ant ${id} is in a squad already`);
    }
    const squad = new Squad(data);
    this.#list.push(squad);
    this.#list.sort((a, b) => a.slot - b.slot);
    for (const id of data.ants) this.#byAnt.set(id, squad);
    this.#version++;
  }

  send(slot: number, order: SquadOrder): void {
    const squad = this.bySlot(slot);
    if (!squad) return;
    squad.send(order);
    this.#version++;
  }

  end(squad: Squad): void {
    const at = this.#list.indexOf(squad);
    if (at < 0) return;
    this.#list.splice(at, 1);
    for (const id of squad.ants) this.#byAnt.delete(id);
    this.#version++;
  }

  /** Ant `antId` is out of its squad: it died, or found no way there. */
  drop(antId: number): void {
    const squad = this.#byAnt.get(antId);
    if (!squad) return;
    squad.remove(antId);
    this.#byAnt.delete(antId);
    this.#version++;
  }

  /** Ant `antId` was hurt (MS-09): out of its squad, it rests until garden time `until`. */
  hurt(antId: number, until: number): void {
    this.drop(antId);
    this.#hurt.set(antId, until);
    this.#version++;
  }

  /** The hurt ants whose rest is over at garden time `now` are free again. */
  heal(now: number): void {
    for (const [id, until] of this.#hurt) if (until <= now) this.#unhurt(id);
  }

  /** Drops the ants that `alive` says are gone. */
  keep(alive: (antId: number) => boolean): void {
    for (const id of this.#byAnt.keys()) if (!alive(id)) this.drop(id);
    for (const id of this.#hurt.keys()) if (!alive(id)) this.#unhurt(id);
  }

  #unhurt(antId: number): void {
    this.#hurt.delete(antId);
    this.#version++;
  }

  hurtAnts(): HurtAnt[] {
    return [...this.#hurt].map(([ant, until]) => ({ ant, until }));
  }

  data(): SquadData[] {
    return this.#list.map((squad) => squad.data());
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#list.length);
    for (const squad of this.#list) squad.hashInto(hasher);
    hasher.uint32(this.#hurt.size);
    for (const [ant, until] of this.#hurt) hasher.uint32(ant).float64(until);
  }
}
