import type { ActivityKind, AntActivity } from '@domain/agents/AntActivity';
import type { Caste } from '@domain/colony/Ant';
import type { BroodStage } from '@domain/colony/Brood';
import type { DepartureCause } from '@domain/colony/Departed';
import type { DomainEventOf } from '@domain/core/DomainEvent';
import { MS_PER_DAY } from '@domain/core/units';
import type { ObservationId } from '@domain/progress/Observation';
import type { FoodKind } from '@domain/world/FoodItem';
import { REGION_NEST, REGION_PLANT } from '@domain/world/Region';
import type { ZonePurpose } from '@domain/world/Zone';
import type { SelectionController } from '../controllers/SelectionController';
import type { AntDetail, SimulationPort } from '../SimulationPort';
import { type AntReason, antReason, sameReason } from './antReason';
import { Presenter } from './Presenter';

export { ANT_NAME_MAX_LENGTH } from '@domain/colony/Ant';

/**
 * Where an ant is, as the card says it: the garden, up a plant (M1-07), a tunnel, or a
 * chamber by its purpose.
 */
export type AntPlace = 'garden' | 'plant' | 'tunnel' | ZonePurpose;

/** The picked ant, as its journal card shows it. */
export interface AntCardModel {
  readonly id: number;
  readonly name: string;
  readonly caste: Caste;
  /** Whole days since hatching (biological time). */
  readonly ageDays: number;
  /** What it is doing, and where; null when nothing moves it. */
  readonly activity: ActivityKind | null;
  readonly place: AntPlace | null;
  /** The food it goes for, works at or carries (M1-06). */
  readonly food: FoodKind | null;
  /** The young one it carries (M2-02). */
  readonly young: BroodStage | null;
  /** Why it does it (M10-12); null when there is nothing to say. */
  readonly reason: AntReason | null;
  /** What it has done so far (M2-03). */
  readonly life: AntLifeStory;
  /** On its way out of the garden for good (where nobody dies). */
  readonly leaving: boolean;
  /** How much more it carries than a usual worker, per cent (M2-08: well-fed larvae). */
  readonly biggerPercent: number;
  /** A big worker raised as a soldier (M8-01b). */
  readonly soldier: boolean;
  /**
   * One of the player's favourites (M2-07d), and whether the star can be given: five are the
   * most, and a memory keeps its star but cannot be given one.
   */
  readonly favourite: boolean;
  readonly canStar: boolean;
  /**
   * An ant that is gone, from the colony's memory: its card is a memorial. `ageDays` is then
   * its age at the end.
   */
  readonly gone: { readonly cause: DepartureCause; readonly daysAgo: number } | null;
}

/** An ant's life story on its card (M2-03, ADR-0034). */
export interface AntLifeStory {
  readonly loads: number;
  readonly milkings: number;
  readonly feedings: number;
  readonly cleanings: number;
  /** Pellets of soil dug and carried out (M3-03). */
  readonly pellets: number;
  /** Tasks seen through as a squad's leader (M10-04). */
  readonly led: number;
  /** Its age in whole days at its first trip outside, load and milking; null: not yet. */
  readonly firstOutDay: number | null;
  readonly firstLoadDay: number | null;
  readonly firstMilkingDay: number | null;
}

export interface AntCardViewModel {
  /** Null when no ant is picked, or the picked one is gone. */
  readonly card: AntCardModel | null;
  readonly following: boolean;
  /** The journal's observation the player just made on this ant (M2-07b), else null. */
  readonly observed: ObservationId | null;
}

/**
 * The ant card's data (M1-03): who the picked ant is and what it is doing, with its life story
 * (M2-03); for an ant that is gone, its memorial.
 */
export class AntCardPresenter extends Presenter<AntCardViewModel> {
  readonly #port: SimulationPort;
  readonly #selection: SelectionController;
  /** The latest observation made, and on which ant; it shows while that ant's card is open. */
  #observed: DomainEventOf<'ObservationMade'> | null = null;

  constructor(port: SimulationPort, selection: SelectionController) {
    super(AntCardPresenter.#build(port, selection, null, null));
    this.#port = port;
    this.#selection = selection;
    // Picking an ant opens its card at once, not at the next refresh.
    selection.onChange(() => {
      if (this.#observed && this.#observed.antId !== selection.selected) this.#observed = null;
      this.refresh();
    });
    port.on('ObservationMade', (event) => {
      this.#observed = event;
      this.refresh();
    });
  }

  protected compute(previous: AntCardViewModel): AntCardViewModel {
    const observed = this.#observed?.id ?? null;
    return AntCardPresenter.#build(this.#port, this.#selection, previous.card, observed);
  }

  static #build(
    port: SimulationPort,
    selection: SelectionController,
    previous: AntCardModel | null,
    observed: ObservationId | null,
  ): AntCardViewModel {
    const id = selection.selected;
    const ant = id === null ? null : port.query({ type: 'Ant', id });
    if (!ant) return { card: null, following: false, observed: null };
    const now = port.query({ type: 'Time' }).bioMs;
    const activity = ant.activity;
    const gone = ant.gone;
    const days = (from: number, to: number) => Math.max(0, Math.floor((to - from) / MS_PER_DAY));
    const card: AntCardModel = {
      id: ant.id,
      name: ant.name,
      caste: ant.caste,
      ageDays: days(ant.bornAt, gone ? gone.at : now),
      activity: activity?.kind ?? null,
      place: placeOf(activity),
      food: activity?.food ?? null,
      young: activity?.young ?? null,
      reason: antReason(activity, port.query({ type: 'Reasons' })),
      life: lifeStory(ant),
      leaving: ant.leaving,
      biggerPercent: ant.biggerPercent,
      soldier: ant.soldier,
      favourite: ant.favourite,
      canStar: !gone && (ant.favourite || starsLeft(port)),
      gone: gone ? { cause: gone.cause, daysAgo: days(gone.at, now) } : null,
    };
    // The same object when nothing changed, so the card does not redraw.
    return {
      card: sameCard(previous, card) ? previous : card,
      following: selection.following && !gone,
      observed,
    };
  }
}

/**
 * The life story, the firsts as the ant's age then. An ant older than the game (the starting
 * colony's: born before the game's biological time began) went out and carried before anyone
 * kept count, so its firsts are not known and are left out.
 */
function lifeStory(ant: AntDetail): AntLifeStory {
  const { life, bornAt } = ant;
  const countedFromBirth = bornAt >= 0;
  const ageAt = (at: number | null) =>
    at === null || !countedFromBirth ? null : Math.max(0, Math.floor((at - bornAt) / MS_PER_DAY));
  return {
    loads: life.loads,
    milkings: life.milkings,
    feedings: life.feedings,
    cleanings: life.cleanings,
    pellets: life.pellets,
    led: life.led,
    firstOutDay: ageAt(life.firstOutAt),
    firstLoadDay: ageAt(life.firstLoadAt),
    firstMilkingDay: ageAt(life.firstMilkingAt),
  };
}

/** Whether another ant can be starred: fewer than five are. */
function starsLeft(port: SimulationPort): boolean {
  const favourites = port.query({ type: 'Favourites' });
  return favourites !== null && favourites.ants.length < favourites.max;
}

function placeOf(activity: AntActivity | null): AntPlace | null {
  if (!activity) return null;
  if (activity.region === REGION_NEST) return activity.chamber ?? 'tunnel';
  return activity.region >= REGION_PLANT ? 'plant' : 'garden';
}

function sameCard(a: AntCardModel | null, b: AntCardModel): a is AntCardModel {
  return (
    a !== null &&
    a.id === b.id &&
    a.name === b.name &&
    a.caste === b.caste &&
    a.ageDays === b.ageDays &&
    a.activity === b.activity &&
    a.place === b.place &&
    a.food === b.food &&
    a.young === b.young &&
    sameReason(a.reason, b.reason) &&
    a.leaving === b.leaving &&
    a.biggerPercent === b.biggerPercent &&
    a.soldier === b.soldier &&
    a.favourite === b.favourite &&
    a.canStar === b.canStar &&
    a.gone?.cause === b.gone?.cause &&
    a.gone?.daysAgo === b.gone?.daysAgo &&
    LIFE_KEYS.every((key) => a.life[key] === b.life[key])
  );
}

const LIFE_KEYS = [
  'loads',
  'milkings',
  'feedings',
  'cleanings',
  'pellets',
  'led',
  'firstOutDay',
  'firstLoadDay',
  'firstMilkingDay',
] as const satisfies readonly (keyof AntLifeStory)[];
