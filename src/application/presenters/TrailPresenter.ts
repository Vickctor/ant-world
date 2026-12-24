import type { RejectionCode } from '@domain/sim/Command';
import type { TrailEndReason } from '@domain/trail/Trails';
import type { FoodKind } from '@domain/world/FoodItem';
import type { TrailController } from '../controllers/TrailController';
import type { TrailInfo, TrailsInfo } from '../gardenInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import { Told } from './Told';

/** What lies at a trail's end: a kind of food, a plant's aphids, or nothing known. */
export type TrailTarget = FoodKind | 'aphids' | 'place';

/**
 * How a trail is: waiting for the weather or for ants, being laid, or how strong it smells.
 */
export type TrailState = 'waiting' | 'laying' | 'faint' | 'medium' | 'strong';

/**
 * A trail's roof (M8-02): not possible yet, not asked for, wanting soil from the mound, being
 * built, or whole.
 */
export type RoofState = 'none' | 'open' | 'soil' | 'building' | 'done';

export interface TrailCard {
  readonly slot: number;
  readonly target: TrailTarget;
  readonly state: TrailState;
  /** How much of it is laid, or how strong it is (0 … 100, in steps of 5). */
  readonly percent: number;
  readonly roof: RoofState;
  /** How much of its roof stands (0 … 100). */
  readonly roofPercent: number;
}

/** The latest news of a trail: it was laid, or is no more. */
export interface TrailNews {
  readonly slot: number;
  readonly kind: TrailEndReason | 'laid' | 'covered';
}

export interface TrailsViewModel {
  /** False without a colony. */
  readonly available: boolean;
  readonly trails: readonly TrailCard[];
  /** As many trails as there can be. */
  readonly full: boolean;
  readonly armed: boolean;
  /** Whether there is a free ant to lay one. */
  readonly free: boolean;
  readonly news: TrailNews | null;
  readonly rejection: RejectionCode | null;
}

const NOTHING: TrailsViewModel = {
  available: false,
  trails: [],
  full: false,
  armed: false,
  free: false,
  news: null,
  rejection: null,
};

export interface TrailPanelRules {
  readonly most: number;
  /** What lies this near a trail's end is what it leads to (mm). */
  readonly endReachMm: number;
  /** Weaker than the first is faint, stronger than the second strong. */
  readonly grades: readonly [number, number];
  /** The garden's plants, by their index. */
  readonly plants: readonly { readonly x: number; readonly z: number }[];
  /** How long news or a refused order is told (real ms). */
  readonly toldMs: number;
}

/** The player's pheromone trails (MS-06, ADR-0070): their cards, the drawing tool, the news. */
export class TrailPresenter extends Presenter<TrailsViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: TrailController;
  readonly #rules: TrailPanelRules;
  readonly #news: Told<TrailNews>;
  readonly #rejected: Told<RejectionCode>;

  constructor(port: SimulationPort, controller: TrailController, rules: TrailPanelRules) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#rules = rules;
    this.#news = new Told(port, rules.toldMs);
    this.#rejected = new Told(port, rules.toldMs);
    const tell = (news: TrailNews) => this.#news.tell(news);
    this.listen(
      port.on('TrailLaid', ({ slot }) => tell({ slot, kind: 'laid' })),
      port.on('TrailCovered', ({ slot }) => tell({ slot, kind: 'covered' })),
      port.on('TrailEnded', ({ slot, reason }) => {
        // The player has just cleared it: nothing to tell.
        if (reason !== 'cleared') tell({ slot, kind: reason });
      }),
      port.on('CommandRejected', ({ command, reason }) => {
        if (command === 'DrawTrail') this.#rejected.tell(reason);
      }),
      controller.onChange(() => {
        this.#rejected.clear();
        if (controller.armed) this.#news.clear();
        this.refresh();
      }),
    );
  }

  protected compute(): TrailsViewModel {
    const info = this.#port.query({ type: 'Trails' });
    if (!info) return NOTHING;
    const cards = info.trails.map((trail) => this.#card(trail, info));
    return {
      available: true,
      trails: cards,
      full: info.trails.length >= this.#rules.most,
      armed: this.#controller.armed,
      free: (this.#port.query({ type: 'Squads' })?.idle ?? 0) > 0,
      news: this.#news.current,
      rejection: this.#rejected.current,
    };
  }

  #card(trail: TrailInfo, { waiting, building }: TrailsInfo): TrailCard {
    const { slot, strength, laid, layers } = trail;
    const [faint, strong] = this.#rules.grades;
    const planned = strength === 0;
    const grade = strength < faint ? 'faint' : strength < strong ? 'medium' : 'strong';
    const state = !planned ? grade : waiting || layers === 0 ? 'waiting' : 'laying';
    const percent = Math.round((planned ? laid : strength) * 20) * 5;
    const roof = roofOf(trail, building);
    const roofPercent = Math.floor((trail.roof ?? 0) * 100);
    return { slot, target: this.#targetOf(trail), state, percent, roof, roofPercent };
  }

  /** The nearest food or aphids the colony knows of at its end. */
  #targetOf({ points }: TrailInfo): TrailTarget {
    const { endReachMm, plants } = this.#rules;
    const [endX = 0, endZ = 0] = points.slice(-2);
    let target: TrailTarget = 'place';
    let nearest = endReachMm;
    const look = (x: number, z: number, what: TrailTarget) => {
      const away = Math.hypot(x - endX, z - endZ);
      if (away > nearest) return;
      nearest = away;
      target = what;
    };
    for (const { x, z, kind, left } of this.#port.query({ type: 'Food' })?.items ?? []) {
      if (left > 0) look(x, z, kind);
    }
    for (const { plant, known } of this.#port.query({ type: 'Aphids' })?.colonies ?? []) {
      const at = plants[plant];
      if (known && at) look(at.x, at.z, 'aphids');
    }
    return target;
  }
}

function roofOf({ roof, strength }: TrailInfo, building: boolean): RoofState {
  if (roof === null) return strength > 0 ? 'open' : 'none';
  if (roof >= 1) return 'done';
  return building ? 'building' : 'soil';
}
