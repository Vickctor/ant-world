import type { PreyKind } from '@domain/prey/PreyBalance';
import type { FoodKind } from '@domain/world/FoodItem';
import { antsWorth } from '../huntInfo';
import type { SimulationPort } from '../SimulationPort';
import type { SquadInfo } from '../squadsInfo';
import { Controller } from './Controller';

/** The numbers of forming a squad (content/balance/directives.ts). */
export interface SquadAim {
  readonly radiusMm: number;
  /** A click this near a piece of food means the food (mm). */
  readonly foodReachMm: number;
  /** How many ants the slider starts at, if there are so many free. */
  readonly startCount: number;
  /** The workers that have a good chance against an insect: a hunt's slider starts there (M8-15). */
  readonly antsForGoodOdds: (kind: PreyKind) => number;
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
  /** The living insect it would hunt (MS-09); the place is then where that is. */
  readonly preyId: number | null;
  readonly prey: PreyKind | null;
}

type Target = Omit<SquadDraft, 'radiusMm'>;

const NO_FOOD = { foodId: null, food: null } as const;
const NO_PREY = { preyId: null, prey: null } as const;

/**
 * The player's squads (MS-05b, ADR-0064). Forming one: the player clicks a piece of food, or
 * arms the tool and clicks a place, says how many of the free ants go, and sends them.
 * Commanding one: the player selects it, and every click on the garden is its new target until
 * the selection is let go. The plan and the selection are the player's view; only forming,
 * sending and disbanding are commands.
 */
export class SquadController extends Controller {
  readonly #port: SimulationPort;
  readonly #aim: SquadAim;
  #armed = false;
  #draft: SquadDraft | null = null;
  #selected: number | null = null;
  #count: number;
  /** How many go on the planned hunt; other plans keep the player's own number. */
  #hunters = 1;

  constructor(port: SimulationPort, aim: SquadAim) {
    super();
    this.#port = port;
    this.#aim = aim;
    this.#count = aim.startCount;
  }

  /** The next click on the garden is the new squad's place. */
  get armed(): boolean {
    return this.#armed;
  }

  get draft(): SquadDraft | null {
    const draft = this.#draft;
    const prey = draft?.preyId == null ? null : this.#preyAt(draft.preyId);
    // The planned hunt's place goes with the insect.
    if (draft && prey && (prey.x !== draft.x || prey.z !== draft.z)) {
      this.#draft = { ...draft, x: prey.x, z: prey.z };
    }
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

  /** How many times as much a soldier counts for in a fight by its skill (M5-04b). */
  get might(): number {
    return this.#port.query({ type: 'Squads' })?.might ?? 1;
  }

  /**
   * How many ants to send, as the player last set it, for a hunt as many as have a good chance
   * until set: as many of them go as can.
   */
  get count(): number {
    return this.#draft?.prey ? this.#hunters : this.#count;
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
    this.changed();
  }

  /** Gives the plan up. */
  cancel(): void {
    if (!this.#armed && !this.#draft) return;
    this.#armed = false;
    this.#draft = null;
    this.changed();
  }

  /** Takes command of squad `slot`; null lets go of it. */
  select(slot: number | null): void {
    if (this.#selected === slot) return;
    this.#selected = slot;
    this.#armed = false;
    this.#draft = null;
    this.changed();
  }

  /** The plan and the selection both go: another tool is taken up. */
  putAway(): void {
    this.cancel();
    this.select(null);
  }

  /** Plans a squad to the food at (x, z); false where there is none. */
  aimAtFood(x: number, z: number): boolean {
    const food = this.#foodAt(x, z);
    if (!food) return false;
    this.#plan({ ...food, radiusMm: this.#aim.radiusMm });
    return true;
  }

  /** Plans a squad to fetch piece `id`, from the food's card (M5-02e); false when it is gone. */
  aimAtFoodId(id: number): boolean {
    const item = this.#port.query({ type: 'Food' })?.items.find((food) => food.id === id);
    return item !== undefined && this.aimAtFood(item.x, item.z);
  }

  /** Plans a squad to (x, z), or to the food there. */
  aimAt(x: number, z: number): void {
    this.#plan({ ...this.#targetAt(x, z), radiusMm: this.#aim.radiusMm });
  }

  /** Plans a squad to hunt insect `id` (MS-09); false when it is gone. */
  aimAtPrey(id: number): boolean {
    const target = this.#preyAt(id);
    if (!target) return false;
    this.#selected = null;
    if (target.prey) this.#hunters = this.#huntersFor(target.prey);
    this.#plan({ ...target, radiusMm: this.#aim.radiusMm });
    return true;
  }

  setCount(count: number): void {
    const ants = Math.max(1, Math.round(count));
    if (this.#draft?.prey) this.#hunters = ants;
    else this.#count = ants;
    this.changed();
  }

  /** Forms the planned squad of `count` ants at most. */
  form(count: number): void {
    const draft = this.#draft;
    if (!draft || count < 1) return;
    const { x, z, foodId, preyId } = draft;
    this.#port.send({ type: 'FormSquad', x, z, foodId, preyId, count });
    this.cancel();
  }

  /** Sends the selected squad to (x, z), or to the food there; false with none selected. */
  sendTo(x: number, z: number): boolean {
    return this.#send(this.#targetAt(x, z));
  }

  /** Sends the selected squad to hunt insect `id` (MS-09); false with none selected. */
  sendToPrey(id: number): boolean {
    const target = this.#preyAt(id);
    return target !== null && this.#send(target);
  }

  /** Takes command of squad `slot` and sends it to hunt insect `id`, from the insect's card. */
  attack(slot: number, id: number): void {
    this.select(slot);
    this.sendToPrey(id);
  }

  /** Puts favourite `choice` (its id as text) at the head of squad `slot`; '' for nobody. */
  lead(slot: number, choice: string): void {
    const antId = choice === '' ? null : Number(choice);
    this.#port.send({ type: 'SetSquadLeader', slot, antId });
  }

  disband(slot: number): void {
    this.#port.send({ type: 'DisbandSquad', slot });
    if (this.#selected === slot) this.select(null);
  }

  #send({ x, z, foodId, preyId }: Target): boolean {
    const slot = this.selected;
    if (slot === null) return false;
    this.#port.send({ type: 'SendSquad', slot, x, z, foodId, preyId });
    return true;
  }

  #huntersFor(prey: PreyKind): number {
    const info = this.#port.query({ type: 'Squads' });
    return antsWorth(this.#aim.antsForGoodOdds(prey), info?.huntSoldiers ?? 0, info?.might);
  }

  #plan(draft: SquadDraft): void {
    this.#armed = false;
    this.#draft = draft;
    this.changed();
  }

  #targetAt(x: number, z: number): Target {
    return this.#foodAt(x, z) ?? { x, z, ...NO_FOOD, ...NO_PREY };
  }

  #preyAt(id: number): Target | null {
    if (id < 0) return null;
    const prey = this.#port.query({ type: 'Prey', id });
    return prey && { x: prey.x, z: prey.z, ...NO_FOOD, preyId: id, prey: prey.kind };
  }

  #foodAt(x: number, z: number): Target | null {
    let best: Target | null = null;
    let nearest = this.#aim.foodReachMm;
    for (const item of this.#port.query({ type: 'Food' })?.items ?? []) {
      const away = Math.hypot(item.x - x, item.z - z);
      if (item.spoiled || item.left <= 0 || away > nearest) continue;
      best = { x: item.x, z: item.z, foodId: item.id, food: item.kind, ...NO_PREY };
      nearest = away;
    }
    return best;
  }
}
