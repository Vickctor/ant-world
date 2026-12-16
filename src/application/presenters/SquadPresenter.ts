import type { Unsubscribe } from '@domain/core/EventBus';
import type { RejectionCode } from '@domain/sim/Command';
import type { SquadEndReason } from '@domain/squad/Squads';
import type { FoodKind } from '@domain/world/FoodItem';
import type { SquadController } from '../controllers/SquadController';
import type { SimulationPort } from '../SimulationPort';
import type { SquadInfo, SquadRest } from '../squadsInfo';
import { Presenter } from './Presenter';

/** What a squad is for: a kind of food, or a place. */
export type SquadTarget = FoodKind | 'place';

/** What a squad does now: on its way, guarding its place, carrying food, or resting and why. */
export type SquadDoing = 'going' | 'guarding' | 'hauling' | SquadRest;

/** A squad's card. */
export interface SquadCard {
  readonly slot: number;
  readonly target: SquadTarget;
  readonly ants: number;
  readonly arrived: number;
  readonly loads: number;
  readonly doing: SquadDoing;
  readonly selected: boolean;
}

/** A squad that is no more, told for a while. */
export interface EndedSquad {
  readonly slot: number;
  readonly reason: SquadEndReason;
  readonly loads: number;
}

export interface SquadsViewModel {
  /** False without a colony: the panel stays away. */
  readonly available: boolean;
  readonly squads: readonly SquadCard[];
  /** As many squads as there can be: no new one. */
  readonly full: boolean;
  /** The next click on the garden is the new squad's place. */
  readonly armed: boolean;
  /** What the planned squad is for; null while none is planned. */
  readonly planned: SquadTarget | null;
  /** How many ants are free, and how many would go. */
  readonly free: number;
  readonly count: number;
  readonly ended: EndedSquad | null;
  /** The last order the model refused, until the next one. */
  readonly rejection: RejectionCode | null;
}

const NO_SQUADS: readonly SquadCard[] = [];
const NOTHING: SquadsViewModel = {
  available: false,
  squads: NO_SQUADS,
  full: false,
  armed: false,
  planned: null,
  free: 0,
  count: 0,
  ended: null,
  rejection: null,
};

export interface SquadPanelRules {
  /** The most squads at a time. */
  readonly most: number;
  /** How long the end of a squad, or a refused order, is told (real ms). */
  readonly toldMs: number;
}

/** The squads' panel (MS-05b, ADR-0064): their cards, planning a new one, and how one ended. */
export class SquadPresenter extends Presenter<SquadsViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: SquadController;
  readonly #rules: SquadPanelRules;
  readonly #stops: readonly Unsubscribe[];
  #ended: { readonly squad: EndedSquad; readonly at: number } | null = null;
  #rejected: { readonly reason: RejectionCode; readonly at: number } | null = null;
  #cards = NO_SQUADS;

  constructor(port: SimulationPort, controller: SquadController, rules: SquadPanelRules) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#rules = rules;
    this.#stops = [
      port.on('SquadEnded', ({ slot, reason, loads }) => {
        this.#ended = { squad: { slot, reason, loads }, at: this.#now() };
      }),
      port.on('CommandRejected', ({ command, reason }) => {
        if (command !== 'FormSquad' && command !== 'SendSquad') return;
        this.#rejected = { reason, at: this.#now() };
      }),
      controller.onChange(() => {
        this.#rejected = null;
        if (controller.armed || controller.draft) this.#ended = null;
        this.refresh();
      }),
    ];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  protected compute(): SquadsViewModel {
    const info = this.#port.query({ type: 'Squads' });
    if (!info) return NOTHING;
    const { armed, draft, count, selected } = this.#controller;
    if (this.#ended && this.#stale(this.#ended.at)) this.#ended = null;
    if (this.#rejected && this.#stale(this.#rejected.at)) this.#rejected = null;
    this.#cards = cards(info.squads, selected, this.#cards);
    return {
      available: true,
      squads: this.#cards,
      full: info.squads.length >= this.#rules.most,
      armed,
      planned: draft && (draft.food ?? 'place'),
      free: info.free,
      count: Math.min(count, info.free),
      ended: this.#ended?.squad ?? null,
      rejection: this.#rejected?.reason ?? null,
    };
  }

  #now(): number {
    return this.#port.query({ type: 'Time' }).wallMs;
  }

  #stale(at: number): boolean {
    return this.#now() - at >= this.#rules.toldMs;
  }
}

/** The cards; the previous list when none changed, so the panel does not re-render. */
function cards(
  squads: readonly SquadInfo[],
  selected: number | null,
  previous: readonly SquadCard[],
): readonly SquadCard[] {
  const next = squads.map((squad, k): SquadCard => {
    const card = cardOf(squad, squad.slot === selected);
    const old = previous[k];
    return old && same(old, card) ? old : card;
  });
  const unchanged =
    next.length === previous.length && next.every((card, k) => card === previous[k]);
  return unchanged ? previous : next;
}

function cardOf(squad: SquadInfo, selected: boolean): SquadCard {
  const { slot, food, members, arrived, loads } = squad;
  const ants = members.length;
  return { slot, target: food ?? 'place', ants, arrived, loads, doing: doingOf(squad), selected };
}

function doingOf({ rest, food, arrived, loads, members }: SquadInfo): SquadDoing {
  if (rest) return rest;
  if (food) return arrived > 0 || loads > 0 ? 'hauling' : 'going';
  return arrived >= members.length ? 'guarding' : 'going';
}

function same(a: SquadCard, b: SquadCard): boolean {
  return (Object.keys(b) as (keyof SquadCard)[]).every((key) => a[key] === b[key]);
}
