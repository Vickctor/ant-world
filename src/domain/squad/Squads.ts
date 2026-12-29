import type { Hashable, StateHasher } from '../core/StateHasher';
import type { Guards } from '../guard/Guards';
import { Squad, type SquadData, type SquadOrder } from './Squad';

export const SQUAD_END_REASONS = ['done', 'disbanded', 'lost', 'backToWork'] as const;
/**
 * Why a squad is no more: the food it was sent for is all taken (or gone), the player disbanded
 * it, none of its ants is left, or all it had were borrowed for a hunt that is over (M8-15).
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
  /** The guard posts (MS-10): their watches are squads of the colony's own. */
  readonly guards: Guards | null;
  readonly #byAnt = new Map<number, Squad>();
  /** The hurt ants (MS-09), by when they are well again: in no squad, but not free either. */
  readonly #hurt = new Map<number, number>();
  #version = 0;
  /**
   * The weather, the midday rest or a note keeps the ants in now: the squads rest in the nest.
   * Told by the `NpcSystem`, for queries; not part of the state.
   */
  sheltering = false;

  constructor(
    saved: readonly SquadData[],
    hurt: readonly HurtAnt[] = [],
    guards: Guards | null = null,
  ) {
    this.guards = guards;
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

  /**
   * The ants in all squads, and the hurt ones resting in the nest: none of them is free. The
   * guards called into squads are not of these: they were not free before either (MS-10).
   */
  get size(): number {
    return this.#byAnt.size + this.#hurt.size - (this.guards?.called ?? 0);
  }

  /** The hurt ants resting in the nest (MS-09). */
  get resting(): number {
    return this.#hurt.size;
  }

  /** Whether ant `antId` is in a squad, stands guard, or rests hurt: it does no other work. */
  has(antId: number): boolean {
    return this.#byAnt.has(antId) || this.#hurt.has(antId) || (this.guards?.has(antId) ?? false);
  }

  /** Whether ant `antId` rests hurt, or frightened by the spider (MS-11). */
  isHurt(antId: number): boolean {
    return this.#hurt.has(antId);
  }

  /** The squad ant `antId` is in, or its guard post's watch. */
  of(antId: number): Squad | null {
    return this.#byAnt.get(antId) ?? this.guards?.of(antId) ?? null;
  }

  /** The player's squad ant `antId` is in: a called guard's too. */
  player(antId: number): Squad | null {
    return this.#byAnt.get(antId) ?? null;
  }

  /** The player's squads and the watches after insect `prey`. */
  hunting(prey: number): Squad[] {
    const watches = this.guards?.posts.map((post) => post.watch) ?? [];
    return [...this.#list, ...watches].filter(({ order }) => order.prey === prey);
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
      if (this.#byAnt.has(id) || this.#hurt.has(id)) {
        throw new RangeError(`Ant ${id} is in a squad already`);
      }
    }
    const squad = new Squad(data);
    this.#list.push(squad);
    this.#list.sort((a, b) => a.slot - b.slot);
    for (const id of data.ants) {
      this.#byAnt.set(id, squad);
      this.guards?.call(id);
    }
    this.#version++;
  }

  /** Puts ant `antId` at the head of `squad` (M10-04), taking it in if it is not of it. */
  head(squad: Squad, antId: number | null): void {
    if (antId !== null && this.#byAnt.get(antId) !== squad) {
      squad.add(antId);
      this.#byAnt.set(antId, squad);
      this.guards?.call(antId);
    }
    squad.leader = antId;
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
    this.#release();
    this.#version++;
  }

  /** The last `count` of `squad` go back to their work (M8-15), not its leader: none is lost. */
  giveBack(squad: Squad, count: number): void {
    const able = [...squad.ants].filter((id) => id !== squad.leader);
    for (const id of able.slice(Math.max(0, able.length - count))) {
      squad.leave(id);
      this.#byAnt.delete(id);
    }
    this.#release();
    this.#version++;
  }

  /** Ant `antId` found no way there: out of its squad, or of its post's watch. */
  drop(antId: number): void {
    const squad = this.#byAnt.get(antId);
    if (!squad) {
      this.guards?.drop(antId);
      return;
    }
    squad.remove(antId);
    this.#byAnt.delete(antId);
    this.#release();
    this.#version++;
  }

  /** Ant `antId` is dead, or unfit for it: in no squad, and no guard. */
  lose(antId: number): void {
    this.guards?.drop(antId);
    if (this.#byAnt.has(antId)) this.drop(antId);
  }

  /** Ant `antId` was hurt (MS-09): out of its squad, it rests until garden time `until`. */
  hurt(antId: number, until: number): void {
    this.lose(antId);
    this.#hurt.set(antId, until);
    this.#version++;
  }

  /** The hurt ants whose rest is over at garden time `now` are free again. */
  heal(now: number): void {
    for (const [id, until] of this.#hurt) if (until <= now) this.#unhurt(id);
  }

  /** Drops the ants that `alive` says are gone. */
  keep(alive: (antId: number) => boolean): void {
    for (const id of this.#byAnt.keys()) if (!alive(id)) this.lose(id);
    for (const id of this.#hurt.keys()) if (!alive(id)) this.#unhurt(id);
  }

  /** The called guards no squad has any more go back to their posts. */
  #release(): void {
    this.guards?.comeBack((ant) => this.#byAnt.has(ant));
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
