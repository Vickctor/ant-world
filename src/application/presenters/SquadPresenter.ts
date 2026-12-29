import type { HuntOdds } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { RejectionCode } from '@domain/sim/Command';
import type { Carried } from '@domain/squad/Squad';
import type { SquadEndReason } from '@domain/squad/Squads';
import type { FoodKind } from '@domain/world/FoodItem';
import type { SquadController } from '../controllers/SquadController';
import { fightStrength, type HuntNews, type OddsOf } from '../huntInfo';
import type { SimulationPort } from '../SimulationPort';
import type { SquadInfo, SquadRest } from '../squadsInfo';
import { Presenter } from './Presenter';
import { type StoreFulls, type StoreNutrient, shareOf, storeFulls, tenthMg } from './storeShare';
import { Told } from './Told';

/** What a squad is for: a kind of food, an insect to hunt (MS-09), or a place. */
export type SquadTarget = FoodKind | PreyKind | 'place';

/**
 * What a squad does now: on its way, guarding its place, carrying food, gathering round an insect
 * or fighting it (MS-09), waiting by food the store chambers have no room for, or resting and why.
 */
export type SquadDoing =
  'going' | 'guarding' | 'hauling' | 'stalking' | 'fighting' | 'storeFull' | SquadRest;

/** Which store chambers are full: their food is not fetched (M3-02c). */
type FullStores = { readonly sugar: boolean; readonly protein: boolean };

const NONE_FULL: FullStores = { sugar: false, protein: false };

/** The stages of a hunt, in order: on its way, closing in, the fight, carrying the meat home. */
export const HUNT_STAGES = ['going', 'stalking', 'fighting', 'hauling'] as const;
export type HuntStage = (typeof HUNT_STAGES)[number];

/** A squad's card. */
export interface SquadCard {
  readonly slot: number;
  readonly target: SquadTarget;
  readonly ants: number;
  /** How many of them are soldiers (M8-01b). */
  readonly soldiers: number;
  readonly arrived: number;
  readonly loads: number;
  /**
   * What it carried most of (M5-02g): the nutrient, its mg to a tenth, and how much of the
   * HUD meter that fills (% to a tenth); null and 0 before the first load.
   */
  readonly nutrient: StoreNutrient | null;
  readonly carriedMg: number;
  readonly carriedShare: number;
  readonly doing: SquadDoing;
  /** The store with no room for its food, while it waits by it ('storeFull'); else null. */
  readonly waitsFor: 'sugar' | 'protein' | null;
  /** What it can expect of the insect it hunts; null when it hunts none. */
  readonly odds: HuntOdds | null;
  /** How far its hunt is; null when it hunts none, or rests. */
  readonly stage: HuntStage | null;
  /** The strength the insect has left (whole %); null when it hunts none. */
  readonly strength: number | null;
  /** The ants lost in this hunt. */
  readonly lost: number;
  /** Its leader and the tasks behind it (M10-04); null and 0 without one. */
  readonly leaderId: number | null;
  readonly leaderLed: number;
  readonly selected: boolean;
}

/** A favourite who may lead a squad. */
export interface LeaderCandidate {
  readonly id: number;
  readonly name: string;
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
  /** The player's favourite workers (M10-04), any of whom may be put at a squad's head. */
  readonly candidates: readonly LeaderCandidate[];
  /** As many squads as there can be: no new one. */
  readonly full: boolean;
  /** The next click on the garden is the new squad's place. */
  readonly armed: boolean;
  /** What the planned squad is for; null while none is planned. */
  readonly planned: SquadTarget | null;
  /** What the planned hunt can expect with `count` ants; null for any other plan. */
  readonly odds: HuntOdds | null;
  /** How many ants can go, for a hunt the borrowed ones too (M8-15), and how many would. */
  readonly free: number;
  /** How many of those are guards at their posts: they are the first to go (MS-10). */
  readonly guards: number;
  /** How many of those a hunt may borrow of the outside workers, and how many of `count` it would. */
  readonly lendable: number;
  readonly lent: number;
  /** How many of the ants going are soldiers (M8-01b): they go first. */
  readonly soldiers: number;
  readonly count: number;
  /** The ants hurt in a hunt, resting in the nest. */
  readonly resting: number;
  /** How the last hunt ended. */
  readonly hunt: HuntNews | null;
  readonly ended: EndedSquad | null;
  /** The last order the model refused, until the next one. */
  readonly rejection: RejectionCode | null;
}

const NO_SQUADS: readonly SquadCard[] = [];
const NO_CANDIDATES: readonly LeaderCandidate[] = [];
const NOTHING: SquadsViewModel = {
  available: false,
  squads: NO_SQUADS,
  candidates: NO_CANDIDATES,
  full: false,
  armed: false,
  planned: null,
  odds: null,
  free: 0,
  guards: 0,
  lendable: 0,
  lent: 0,
  soldiers: 0,
  count: 0,
  resting: 0,
  hunt: null,
  ended: null,
  rejection: null,
};

export interface SquadPanelRules {
  /** The most squads at a time. */
  readonly most: number;
  /** How long the end of a squad, or a refused order, is told (real ms). */
  readonly toldMs: number;
  readonly oddsOf: OddsOf;
}

/** The commands whose refusal the panel tells. */
const SQUAD_COMMANDS: readonly string[] = ['FormSquad', 'SendSquad', 'SetSquadLeader'];

/** The squads' panel (MS-05b, ADR-0064): their cards, planning a new one, and how one ended. */
export class SquadPresenter extends Presenter<SquadsViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: SquadController;
  readonly #rules: SquadPanelRules;
  readonly #hunt: Told<HuntNews>;
  readonly #ended: Told<EndedSquad>;
  readonly #rejected: Told<RejectionCode>;

  constructor(port: SimulationPort, controller: SquadController, rules: SquadPanelRules) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#rules = rules;
    this.#hunt = new Told(port, rules.toldMs);
    this.#ended = new Told(port, rules.toldMs);
    this.#rejected = new Told(port, rules.toldMs);
    this.listen(
      port.on('SquadEnded', ({ slot, reason, loads }) => {
        this.#ended.tell({ slot, reason, loads });
      }),
      port.on('HuntEnded', ({ slot, prey, outcome, lost }) => {
        this.#hunt.tell({ slot, prey, outcome, lost });
      }),
      port.on('CommandRejected', ({ command, reason }) => {
        if (!SQUAD_COMMANDS.includes(command)) return;
        this.#rejected.tell(reason);
      }),
      controller.onChange(() => {
        this.#rejected.clear();
        if (controller.armed || controller.draft) {
          this.#ended.clear();
          this.#hunt.clear();
        }
        this.refresh();
      }),
    );
  }

  protected compute(): SquadsViewModel {
    const info = this.#port.query({ type: 'Squads' });
    if (!info) return NOTHING;
    const { armed, draft, count, selected } = this.#controller;
    const oddsOf: StrengthOdds = (prey, ants, soldiers) =>
      this.#rules.oddsOf(prey, fightStrength(ants, soldiers, info.might));
    const fulls = storeFulls(this.#port);
    const full = this.#port.query({ type: 'Chambers' })?.full ?? NONE_FULL;
    const lendable = draft?.prey ? info.lendable : 0;
    const able = info.free + lendable;
    const going = Math.min(count, able);
    const pool = draft?.prey ? info.huntSoldiers : info.freeSoldiers;
    return {
      available: true,
      squads: info.squads.map((squad) =>
        cardOf(squad, squad.slot === selected, oddsOf, fulls, full),
      ),
      candidates: this.#workerFavourites(),
      full: info.squads.length >= this.#rules.most,
      armed,
      planned: draft && (draft.prey ?? draft.food ?? 'place'),
      odds: draft?.prey ? oddsOf(draft.prey, going, pool) : null,
      free: able,
      guards: info.guards,
      ...{ lendable, lent: Math.max(0, going - info.free) },
      soldiers: Math.min(going, pool),
      count: going,
      resting: info.resting,
      hunt: this.#hunt.current,
      ended: this.#ended.current,
      rejection: this.#rejected.current,
    };
  }

  /** The favourite workers. */
  #workerFavourites(): readonly LeaderCandidate[] {
    const favourites = this.#port.query({ type: 'Favourites' })?.ants ?? [];
    const workers = favourites.filter(({ caste }) => caste !== 'queen');
    return workers.map(({ id, name }) => ({ id, name }));
  }
}

/** How a hunt by so many ants, `soldiers` of them soldiers, may go. */
type StrengthOdds = (prey: PreyKind, ants: number, soldiers: number) => ReturnType<OddsOf>;

function cardOf(
  squad: SquadInfo,
  selected: boolean,
  oddsOf: StrengthOdds,
  fulls: StoreFulls,
  full: FullStores,
): SquadCard {
  const { slot, food, prey, members, soldiers, arrived, loads } = squad;
  const ants = members.length;
  const target = prey ?? food ?? 'place';
  const odds = prey ? oddsOf(prey, ants, soldiers) : null;
  const waitsFor = waitingFor(squad, full);
  const doing = waitsFor ? 'storeFull' : doingOf(squad);
  const strength = squad.vigour === null ? null : Math.ceil(squad.vigour * 100);
  const hunt = { stage: stageOf(squad, doing), strength, lost: squad.lost };
  const haul = haulOf(squad.carried, fulls);
  const who = { ants, soldiers, arrived, leaderId: squad.leader, leaderLed: squad.leaderLed };
  return { slot, target, ...who, loads, ...haul, doing, waitsFor, odds, ...hunt, selected };
}

/** The store with no room for the food a squad is out for: its ants wait (M3-02c). */
function waitingFor(
  { rest, food, foodMain }: SquadInfo,
  full: FullStores,
): 'sugar' | 'protein' | null {
  if (rest || !food || (foodMain !== 'sugar' && foodMain !== 'protein')) return null;
  return full[foodMain] ? foodMain : null;
}

/** The nutrient a squad carried most of, in mg and as a share of its HUD meter (M5-02g). */
function haulOf(carried: Carried, fulls: StoreFulls) {
  const mgs: Record<StoreNutrient, number> = {
    protein: carried.proteinMg,
    sugar: carried.sugarMg,
    water: carried.waterMg,
  };
  let nutrient: StoreNutrient | null = null;
  for (const kind of ['protein', 'sugar', 'water'] as const) {
    if (mgs[kind] > 0 && (nutrient === null || mgs[kind] > mgs[nutrient])) nutrient = kind;
  }
  if (nutrient === null) return { nutrient, carriedMg: 0, carriedShare: 0 };
  const mg = mgs[nutrient];
  return { nutrient, carriedMg: tenthMg(mg), carriedShare: shareOf(mg, fulls[nutrient]) };
}

/** Carrying a hunted insect's meat is the hunt's last stage. */
function stageOf({ prey, food }: SquadInfo, doing: SquadDoing): HuntStage | null {
  const meat = food?.startsWith('prey') ?? false;
  if (meat && (doing === 'going' || doing === 'hauling')) return 'hauling';
  return prey ? (HUNT_STAGES.find((stage) => stage === doing) ?? null) : null;
}

function doingOf({ rest, food, prey, attacking, arrived, loads, members }: SquadInfo): SquadDoing {
  if (rest) return rest;
  if (attacking) return 'fighting';
  if (prey) return arrived > 0 ? 'stalking' : 'going';
  if (food) return arrived > 0 || loads > 0 ? 'hauling' : 'going';
  return arrived >= members.length ? 'guarding' : 'going';
}
