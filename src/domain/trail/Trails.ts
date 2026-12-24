import type { Hashable, StateHasher } from '../core/StateHasher';
import type { BuildSite, BuildSites } from '../works/BuildSite';
import { Trail, type TrailBalance, type TrailData } from './Trail';

export const TRAIL_END_REASONS = ['faded', 'washed', 'cleared', 'blocked'] as const;
/**
 * Why a trail is no more: nobody carried food along it for long, the rain washed it off, the
 * player cleared it, or no ant found a way along it.
 */
export type TrailEndReason = (typeof TRAIL_END_REASONS)[number];

/**
 * The player's pheromone trails (MS-06, ADR-0070): those drawn and those that smell. Asked on
 * the tick path (`laidBy`, `bySlot`, `leadingTo`); allocates nothing there.
 */
export class Trails implements Hashable, BuildSites {
  readonly #balance: TrailBalance;
  /** In the order of their slots. */
  readonly #list: Trail[] = [];
  readonly #byAnt = new Map<number, Trail>();
  #version = 0;

  constructor(saved: readonly TrailData[], balance: TrailBalance) {
    this.#balance = balance;
    for (const data of saved) this.#add(data);
  }

  /** Grows when a trail begins or stops smelling: the ants' ways are laid anew then. */
  get version(): number {
    return this.#version;
  }

  get list(): readonly Trail[] {
    return this.#list;
  }

  /** The ants laying trails: none of them is free. */
  get size(): number {
    return this.#byAnt.size;
  }

  has(ant: number): boolean {
    return this.#byAnt.has(ant);
  }

  /** The trail ant `ant` is laying, or null. */
  laidBy(ant: number): Trail | null {
    return this.#byAnt.get(ant) ?? null;
  }

  bySlot(slot: number): Trail | null {
    for (const trail of this.#list) if (trail.slot === slot) return trail;
    return null;
  }

  /** The lowest of the slots 1 … `most` without a trail, or null. */
  freeSlot(most: number): number | null {
    for (let slot = 1; slot <= most; slot++) if (!this.bySlot(slot)) return slot;
    return null;
  }

  draw(slot: number, points: readonly number[]): void {
    this.#add({ slot, points, strength: 0, laidMm: 0, layers: [], roof: null });
  }

  /** A trail the player's ant laid as she came home (M9-05): it smells at once. */
  lay(slot: number, points: readonly number[]): void {
    this.draw(slot, points);
    this.bySlot(slot)?.lay();
    this.#version++;
  }

  send(trail: Trail, ants: readonly number[]): void {
    trail.send(ants);
    for (const ant of ants) this.#byAnt.set(ant, trail);
  }

  /** Ant `ant` lays no trail any more: it died, was hurt or found no way. */
  drop(ant: number): void {
    this.#byAnt.get(ant)?.drop(ant);
    this.#byAnt.delete(ant);
  }

  /** Ant `ant` has walked its trail to the end; returns whether that is what laid it. */
  finish(ant: number): boolean {
    const trail = this.#byAnt.get(ant);
    if (!trail) return false;
    const first = !trail.laid;
    trail.finish(ant);
    this.#byAnt.delete(ant);
    if (first) this.#version++;
    return first;
  }

  end(trail: Trail): void {
    const at = this.#list.indexOf(trail);
    if (at < 0) return;
    this.#list.splice(at, 1);
    for (const ant of trail.layers) this.#byAnt.delete(ant);
    if (trail.laid) this.#version++;
  }

  /** The strongest trail that leads to (x, z), or null. */
  leadingTo(x: number, z: number): Trail | null {
    let best: Trail | null = null;
    for (const trail of this.#list) {
      if (!trail.laid || trail.strength <= (best?.strength ?? 0)) continue;
      const away = Math.hypot(trail.endX - x, trail.endZ - z);
      if (away <= this.#balance.endReachMm) best = trail;
    }
    return best;
  }

  /**
   * The trail the ants take to (x, z), `straightMm` from the entrance (for the time-away
   * labour): one that leads there, and is not much longer than the straight way.
   */
  takenTo(x: number, z: number, straightMm: number): Trail | null {
    const trail = this.leadingTo(x, z);
    return trail && trail.lengthMm <= straightMm * this.#balance.detour ? trail : null;
  }

  /** Whether any trail has its whole roof (M8-02): in rain the ants go out along it. */
  get anyCovered(): boolean {
    for (const trail of this.#list) if (trail.covered) return true;
    return false;
  }

  /** Whether a trail with its whole roof leads to (x, z). */
  coveredTo(x: number, z: number): boolean {
    for (const trail of this.#list) {
      if (!trail.covered) continue;
      if (Math.hypot(trail.endX - x, trail.endZ - z) <= this.#balance.endReachMm) return true;
    }
    return false;
  }

  /** Whether (x, z) lies under a whole roof. */
  hides(x: number, z: number): boolean {
    for (const trail of this.#list) {
      if (trail.covered && trail.passes(x, z, this.#balance.halfWidthMm)) return true;
    }
    return false;
  }

  /** The first roof still being built. */
  next(): BuildSite | null {
    for (const { roof } of this.#list) if (roof && !roof.done) return roof;
    return null;
  }

  byKey(key: number): BuildSite | null {
    return this.bySlot(key)?.roof ?? null;
  }

  data(): TrailData[] {
    return this.#list.map((trail) => trail.data());
  }

  #add(data: TrailData): void {
    if (this.bySlot(data.slot)) throw new RangeError(`Trail ${data.slot} is there already`);
    const trail = new Trail(data, this.#balance);
    this.#list.push(trail);
    this.#list.sort((a, b) => a.slot - b.slot);
    for (const ant of data.layers) this.#byAnt.set(ant, trail);
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#list.length);
    for (const trail of this.#list) trail.hashInto(hasher);
  }
}
