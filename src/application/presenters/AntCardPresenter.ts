import type { ActivityKind, AntActivity } from '@domain/agents/AntActivity';
import type { Caste } from '@domain/colony/Ant';
import type { BroodStage } from '@domain/colony/Brood';
import { MS_PER_DAY } from '@domain/core/units';
import type { FoodKind } from '@domain/world/FoodItem';
import { REGION_NEST, REGION_PLANT } from '@domain/world/Region';
import type { ChamberPurpose } from '@domain/world/Zone';
import type { SelectionController } from '../controllers/SelectionController';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export { ANT_NAME_MAX_LENGTH } from '@domain/colony/Ant';

/**
 * Where an ant is, as the card says it: the garden, up a plant (M1-07), a tunnel, or a
 * chamber by its purpose.
 */
export type AntPlace = 'garden' | 'plant' | 'tunnel' | ChamberPurpose;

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
}

export interface AntCardViewModel {
  /** Null when no ant is picked, or the picked one is gone. */
  readonly card: AntCardModel | null;
  readonly following: boolean;
}

/** The ant card's data (M1-03): who the picked ant is and what it is doing. */
export class AntCardPresenter extends Presenter<AntCardViewModel> {
  readonly #port: SimulationPort;
  readonly #selection: SelectionController;

  constructor(port: SimulationPort, selection: SelectionController) {
    super(AntCardPresenter.#build(port, selection, null));
    this.#port = port;
    this.#selection = selection;
    // Picking an ant opens its card at once, not at the next refresh.
    selection.onChange(() => this.refresh());
  }

  protected compute(previous: AntCardViewModel): AntCardViewModel {
    return AntCardPresenter.#build(this.#port, this.#selection, previous.card);
  }

  static #build(
    port: SimulationPort,
    selection: SelectionController,
    previous: AntCardModel | null,
  ): AntCardViewModel {
    const id = selection.selected;
    const ant = id === null ? null : port.query({ type: 'Ant', id });
    if (!ant) return { card: null, following: false };
    const now = port.query({ type: 'Time' }).bioMs;
    const activity = ant.activity;
    const card: AntCardModel = {
      id: ant.id,
      name: ant.name,
      caste: ant.caste,
      ageDays: Math.max(0, Math.floor((now - ant.bornAt) / MS_PER_DAY)),
      activity: activity?.kind ?? null,
      place: placeOf(activity),
      food: activity?.food ?? null,
      young: activity?.young ?? null,
    };
    // The same object when nothing changed, so the card does not redraw.
    return { card: sameCard(previous, card) ? previous : card, following: selection.following };
  }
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
    a.young === b.young
  );
}
