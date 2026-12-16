import type { Unsubscribe } from '@domain/core/EventBus';
import type { FoodKind } from '@domain/world/FoodItem';
import type { SimulationPort } from '../SimulationPort';

/** The numbers of calling a rally (content/balance/directives.ts). */
export interface RallyAim {
  readonly radiusMm: number;
  /** A click this near a piece of food means the food (mm). */
  readonly foodReachMm: number;
  /** How many ants the slider starts at, if there are so many free. */
  readonly startCount: number;
}

/** A circle on the garden (mm). */
export interface GardenCircle {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
}

/** The rally being planned: its place, and the food there if it was called to some. */
export interface RallyDraft extends GardenCircle {
  readonly foodId: number | null;
  readonly food: FoodKind | null;
}

/**
 * Calling a rally (MS-05, ADR-0063): the player clicks a piece of food, or arms the tool and
 * clicks a place; says how many of the free ants go; and sends them. The plan is the player's
 * view; only the call itself is a command.
 */
export class RallyController {
  readonly #port: SimulationPort;
  readonly #aim: RallyAim;
  readonly #listeners = new Set<() => void>();
  #armed = false;
  #draft: RallyDraft | null = null;
  #count: number;

  constructor(port: SimulationPort, aim: RallyAim) {
    this.#port = port;
    this.#aim = aim;
    this.#count = aim.startCount;
  }

  /** The next click on the garden is the rally's place. */
  get armed(): boolean {
    return this.#armed;
  }

  get draft(): RallyDraft | null {
    return this.#draft;
  }

  /** How many ants to send, as the player last set it: as many of them go as are free. */
  get count(): number {
    return this.#count;
  }

  get radiusMm(): number {
    return this.#aim.radiusMm;
  }

  /** The circle to show on the garden: the plan's, or the running rally's. */
  get circle(): GardenCircle | null {
    return this.#draft ?? this.#port.query({ type: 'Rally' })?.running ?? null;
  }

  arm(): void {
    this.#armed = true;
    this.#draft = null;
    this.#changed();
  }

  /** Gives the plan up. */
  cancel(): void {
    if (!this.#armed && !this.#draft) return;
    this.#armed = false;
    this.#draft = null;
    this.#changed();
  }

  /** Whether a click at (x, z) would mean a piece of food. */
  overFood(x: number, z: number): boolean {
    return this.#foodAt(x, z) !== null;
  }

  /** Plans a rally to the food at (x, z); false where there is none. */
  aimAtFood(x: number, z: number): boolean {
    const food = this.#foodAt(x, z);
    if (!food) return false;
    this.#plan({ ...food, radiusMm: this.#aim.radiusMm });
    return true;
  }

  /** Plans a rally to (x, z), or to the food there. */
  aimAt(x: number, z: number): void {
    if (this.aimAtFood(x, z)) return;
    this.#plan({ x, z, radiusMm: this.#aim.radiusMm, foodId: null, food: null });
  }

  setCount(count: number): void {
    this.#count = Math.max(1, Math.round(count));
    this.#changed();
  }

  /** Sends the planned rally's ants: `count` of them at most. */
  send(count: number): void {
    const draft = this.#draft;
    if (!draft || count < 1) return;
    const { x, z, foodId } = draft;
    this.#port.send({ type: 'CallRally', x, z, foodId, count });
    this.cancel();
  }

  /** Calls the running rally's ants back. */
  recall(): void {
    this.#port.send({ type: 'EndRally' });
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #plan(draft: RallyDraft): void {
    this.#armed = false;
    this.#draft = draft;
    this.#changed();
  }

  #foodAt(x: number, z: number): Omit<RallyDraft, 'radiusMm'> | null {
    let best: Omit<RallyDraft, 'radiusMm'> | null = null;
    let nearest = this.#aim.foodReachMm;
    for (const item of this.#port.query({ type: 'Food' })?.items ?? []) {
      const away = Math.hypot(item.x - x, item.z - z);
      if (item.spoiled || item.left <= 0 || away > nearest) continue;
      best = { x: item.x, z: item.z, foodId: item.id, food: item.kind };
      nearest = away;
    }
    return best;
  }

  #changed(): void {
    for (const listener of this.#listeners) listener();
  }
}
