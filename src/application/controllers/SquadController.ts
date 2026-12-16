import type { Unsubscribe } from '@domain/core/EventBus';
import type { FoodKind } from '@domain/world/FoodItem';
import type { SimulationPort } from '../SimulationPort';
import type { SquadInfo } from '../squadsInfo';

/** The numbers of forming a squad (content/balance/directives.ts). */
export interface SquadAim {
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

/** The squad being planned: where it would go, and the food there if it is for some. */
export interface SquadDraft extends GardenCircle {
  readonly foodId: number | null;
  readonly food: FoodKind | null;
}

type Target = Omit<SquadDraft, 'radiusMm'>;

/**
 * The player's squads (MS-05b, ADR-0064). Forming one: the player clicks a piece of food, or
 * arms the tool and clicks a place, says how many of the free ants go, and sends them.
 * Commanding one: the player selects it, and every click on the garden is its new target until
 * the selection is let go. The plan and the selection are the player's view; only forming,
 * sending and disbanding are commands.
 */
export class SquadController {
  readonly #port: SimulationPort;
  readonly #aim: SquadAim;
  readonly #listeners = new Set<() => void>();
  #armed = false;
  #draft: SquadDraft | null = null;
  #selected: number | null = null;
  #count: number;

  constructor(port: SimulationPort, aim: SquadAim) {
    this.#port = port;
    this.#aim = aim;
    this.#count = aim.startCount;
  }

  /** The next click on the garden is the new squad's place. */
  get armed(): boolean {
    return this.#armed;
  }

  get draft(): SquadDraft | null {
    return this.#draft;
  }

  /** The slot of the squad the player commands now; null for none, or when it is no more. */
  get selected(): number | null {
    if (this.#selected !== null && !this.squads.some((s) => s.slot === this.#selected)) {
      this.#selected = null;
    }
    return this.#selected;
  }

  get squads(): readonly SquadInfo[] {
    return this.#port.query({ type: 'Squads' })?.squads ?? [];
  }

  /** How many ants to send, as the player last set it: as many of them go as are free. */
  get count(): number {
    return this.#count;
  }

  get radiusMm(): number {
    return this.#aim.radiusMm;
  }

  /** The slot of the squad ant `antId` is in, or null. */
  squadOf(antId: number): number | null {
    return this.squads.find((squad) => squad.members.includes(antId))?.slot ?? null;
  }

  arm(): void {
    this.#armed = true;
    this.#draft = null;
    this.#selected = null;
    this.#changed();
  }

  /** Gives the plan up. */
  cancel(): void {
    if (!this.#armed && !this.#draft) return;
    this.#armed = false;
    this.#draft = null;
    this.#changed();
  }

  /** Takes command of squad `slot`; null lets go of it. */
  select(slot: number | null): void {
    if (this.#selected === slot) return;
    this.#selected = slot;
    this.#armed = false;
    this.#draft = null;
    this.#changed();
  }

  /** The plan and the selection both go: another tool is taken up. */
  putAway(): void {
    this.cancel();
    this.select(null);
  }

  /** Whether a click at (x, z) would mean a piece of food. */
  overFood(x: number, z: number): boolean {
    return this.#foodAt(x, z) !== null;
  }

  /** Plans a squad to the food at (x, z); false where there is none. */
  aimAtFood(x: number, z: number): boolean {
    const food = this.#foodAt(x, z);
    if (!food) return false;
    this.#plan({ ...food, radiusMm: this.#aim.radiusMm });
    return true;
  }

  /** Plans a squad to (x, z), or to the food there. */
  aimAt(x: number, z: number): void {
    this.#plan({ ...this.#targetAt(x, z), radiusMm: this.#aim.radiusMm });
  }

  setCount(count: number): void {
    this.#count = Math.max(1, Math.round(count));
    this.#changed();
  }

  /** Forms the planned squad of `count` ants at most. */
  form(count: number): void {
    const draft = this.#draft;
    if (!draft || count < 1) return;
    const { x, z, foodId } = draft;
    this.#port.send({ type: 'FormSquad', x, z, foodId, count });
    this.cancel();
  }

  /** Sends the selected squad to (x, z), or to the food there; false with none selected. */
  sendTo(x: number, z: number): boolean {
    const slot = this.selected;
    if (slot === null) return false;
    const { food: _, ...target } = this.#targetAt(x, z);
    this.#port.send({ type: 'SendSquad', slot, ...target });
    return true;
  }

  disband(slot: number): void {
    this.#port.send({ type: 'DisbandSquad', slot });
    if (this.#selected === slot) this.select(null);
  }

  onChange(listener: () => void): Unsubscribe {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  #plan(draft: SquadDraft): void {
    this.#armed = false;
    this.#draft = draft;
    this.#changed();
  }

  #targetAt(x: number, z: number): Target {
    return this.#foodAt(x, z) ?? { x, z, foodId: null, food: null };
  }

  #foodAt(x: number, z: number): Target | null {
    let best: Target | null = null;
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
