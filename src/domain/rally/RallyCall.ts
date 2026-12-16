import type { Hashable, StateHasher } from '../core/StateHasher';

export const RALLY_END_REASONS = ['done', 'time', 'recalled', 'shelter', 'away', 'lost'] as const;
/**
 * Why a rally ended: its food is all taken (or gone), its time is up, the player called it
 * back, the weather keeps the ants in, the player is away, or none of its ants are left.
 */
export type RallyEndReason = (typeof RALLY_END_REASONS)[number];

/** A rally as plain data: where the ants gather, for what, until when, and who they are. */
export interface RallyData {
  /** The place (mm), and the circle around it they keep to. */
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** The piece of food it was called to, or null for a place. */
  readonly item: number | null;
  /** Garden time (ms) when it ends by itself. */
  readonly untilMs: number;
  /** The ids of its ants. */
  readonly ants: readonly number[];
  /** Bites and crops taken by its ants so far. */
  readonly loads: number;
}

/**
 * The player's rally (MS-05, ADR-0063): free ants called to a place or a piece of food of the
 * garden. One at a time. Its ants leave the colony's split alone: they are named here, and the
 * brain sends them to the rally before anything else. Asked on the tick path (`has`);
 * allocates nothing there.
 */
export class RallyCall implements Hashable {
  #call: RallyData | null = null;
  readonly #ants = new Set<number>();
  #loads = 0;
  #version = 0;
  /**
   * The weather or the midday rest keeps the ants in now, so none can be called. Worked out by
   * the `RallySystem`; not part of the state.
   */
  sheltering = false;

  constructor(saved: RallyData | null) {
    if (saved) this.start(saved);
    this.#version = 0;
  }

  /** Grows when a rally begins or ends. */
  get version(): number {
    return this.#version;
  }

  get active(): boolean {
    return this.#call !== null;
  }

  /** Where and for what, while one runs. */
  get call(): Omit<RallyData, 'ants' | 'loads'> | null {
    return this.#call;
  }

  get size(): number {
    return this.#ants.size;
  }

  get loads(): number {
    return this.#loads;
  }

  has(antId: number): boolean {
    return this.#ants.has(antId);
  }

  /** Whether the rally is for this piece of food: the one it was called to, or any in its circle. */
  wants(item: { readonly id: number; readonly x: number; readonly z: number }): boolean {
    const call = this.#call;
    if (!call) return false;
    if (call.item !== null) return call.item === item.id;
    return Math.hypot(item.x - call.x, item.z - call.z) <= call.radiusMm;
  }

  /** Begins a rally; one that runs gives way to it. */
  start(data: RallyData): void {
    if (data.ants.length === 0) throw new RangeError('A rally needs ants');
    this.#call = data;
    this.#ants.clear();
    for (const id of data.ants) this.#ants.add(id);
    this.#loads = data.loads;
    this.#version++;
  }

  end(): void {
    this.#call = null;
    this.#ants.clear();
    this.#loads = 0;
    this.#version++;
  }

  /** Ant `antId` is out of it: it died, or found no way there. */
  drop(antId: number): void {
    this.#ants.delete(antId);
  }

  /** Drops the ants that `alive` says are gone. */
  keep(alive: (antId: number) => boolean): void {
    for (const id of this.#ants) if (!alive(id)) this.#ants.delete(id);
  }

  /** One of its ants took a load. */
  took(): void {
    if (this.#call) this.#loads++;
  }

  data(): RallyData | null {
    const call = this.#call;
    return call && { ...call, ants: [...this.#ants], loads: this.#loads };
  }

  hashInto(hasher: StateHasher): void {
    const call = this.#call;
    hasher.uint32(call ? 1 : 0);
    if (!call) return;
    hasher
      .float64(call.x)
      .float64(call.z)
      .float64(call.radiusMm)
      .float64(call.item ?? -1)
      .float64(call.untilMs)
      .uint32(this.#loads)
      .uint32(this.#ants.size);
    for (const id of this.#ants) hasher.uint32(id);
  }
}
