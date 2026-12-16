import type { Hashable, StateHasher } from '../core/StateHasher';
import { Squad, type SquadData, type SquadOrder } from './Squad';

export const SQUAD_END_REASONS = ['done', 'disbanded', 'lost'] as const;
/**
 * Why a squad is no more: the food it was sent for is all taken (or gone), the player disbanded
 * it, or none of its ants is left.
 */
export type SquadEndReason = (typeof SQUAD_END_REASONS)[number];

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
  #version = 0;
  /**
   * The weather, the midday rest or a note keeps the ants in now: the squads rest in the nest.
   * Told by the `NpcSystem`, for queries; not part of the state.
   */
  sheltering = false;

  constructor(saved: readonly SquadData[]) {
    for (const data of saved) this.form(data);
    this.#version = 0;
  }

  /** Grows when a squad is formed, sent elsewhere or ends, and when it loses an ant. */
  get version(): number {
    return this.#version;
  }

  get list(): readonly Squad[] {
    return this.#list;
  }

  /** The ants in all squads. */
  get size(): number {
    return this.#byAnt.size;
  }

  has(antId: number): boolean {
    return this.#byAnt.has(antId);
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
      if (this.#byAnt.has(id)) throw new RangeError(`Ant ${id} is in a squad already`);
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

  /** Drops the ants that `alive` says are gone. */
  keep(alive: (antId: number) => boolean): void {
    for (const id of this.#byAnt.keys()) if (!alive(id)) this.drop(id);
  }

  data(): SquadData[] {
    return this.#list.map((squad) => squad.data());
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#list.length);
    for (const squad of this.#list) squad.hashInto(hasher);
  }
}
