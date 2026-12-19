import type { FoodKind } from '@domain/world/FoodItem';
import type { FoodController } from '../controllers/FoodController';
import type { FoodItemDetail, SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';
import { type StoreFulls, type StoreNutrient, shareOf, storeFulls } from './storeShare';

export type FoodNutrient = StoreNutrient;

/** What is left of one of a piece's nutrients, of what it held (mg, rounded as shown). */
export interface FoodAmount {
  readonly nutrient: FoodNutrient;
  readonly leftMg: number;
  readonly wholeMg: number;
  /** Shown with two decimals (a drop's sugar), else with one. */
  readonly fine: boolean;
  /** How much of its HUD meter what is left would fill, % to a tenth (M5-02g). */
  readonly share: number;
}

/** The open piece of food's card (M5-02e), in the numbers it shows. */
export interface FoodCardModel {
  readonly id: number;
  readonly kind: FoodKind;
  readonly spoiled: boolean;
  /** A fallen fruit gone soft and brown (M5-02f): still good to the ants. */
  readonly rotting: boolean;
  /** Its nutrients, the main one first; none it never held. */
  readonly amounts: readonly FoodAmount[];
  /** Whole garden hours it stays fresh, rounded down; null once it has spoiled or rots. */
  readonly freshHours: number | null;
  /** Whole garden hours until it is gone, rounded down. */
  readonly goneHours: number;
  /** A squad can still be sent for it. */
  readonly fetchable: boolean;
  readonly kid: boolean;
}

export interface FoodViewModel {
  readonly card: FoodCardModel | null;
}

const NONE: FoodViewModel = { card: null };
const MS_PER_HOUR = 3_600_000;

/**
 * The card of the piece of food the player clicked (M5-02e, ADR-0091): what is left of it, as
 * the ants carry it off a bite at a time, and how long it keeps. It closes by itself once the
 * piece is gone or out of view.
 */
export class FoodPresenter extends Presenter<FoodViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: FoodController;
  readonly #stop: () => void;

  constructor(port: SimulationPort, controller: FoodController) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.#stop = controller.onChange(() => this.refresh());
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: FoodViewModel): FoodViewModel {
    const id = this.#controller.opened;
    const item = id === null ? null : this.#port.query({ type: 'FoodItem', id });
    if (!item) return NONE;
    const kid = this.#port.query({ type: 'Game' }).difficulty === 'kid';
    const card = cardOf(item, kid, storeFulls(this.#port));
    return previous.card && keyOf(previous.card) === keyOf(card) ? previous : { card };
  }
}

function cardOf(item: FoodItemDetail, kid: boolean, fulls: StoreFulls): FoodCardModel {
  const amounts: FoodAmount[] = [];
  const { left, whole } = item;
  amount(amounts, 'protein', left.proteinMg, whole.proteinMg, fulls.protein);
  amount(amounts, 'sugar', left.sugarMg, whole.sugarMg, fulls.sugar);
  amount(amounts, 'water', left.waterMg, whole.waterMg, fulls.water);
  amounts.sort((a, b) => b.wholeMg - a.wholeMg);
  const leftMg = item.left.proteinMg + item.left.sugarMg + item.left.waterMg;
  return {
    id: item.id,
    kind: item.kind,
    spoiled: item.spoiled,
    rotting: item.rotting && !item.spoiled,
    amounts,
    freshHours: item.spoiled || item.rotting ? null : Math.floor(item.freshForMs / MS_PER_HOUR),
    goneHours: Math.floor(item.goneInMs / MS_PER_HOUR),
    fetchable: !item.spoiled && leftMg > 0,
    kid,
  };
}

function amount(
  out: FoodAmount[],
  nutrient: FoodNutrient,
  left: number,
  whole: number,
  fullMg: number,
): void {
  if (!(whole > 0)) return;
  const fine = whole < 1;
  const step = fine ? 100 : 10;
  const round = (mg: number) => Math.round(mg * step) / step;
  const share = shareOf(left, fullMg);
  out.push({ nutrient, leftMg: round(left), wholeMg: round(whole), fine, share });
}

function keyOf(card: FoodCardModel): string {
  const amounts = card.amounts
    .map((a) => `${a.nutrient}:${a.leftMg}/${a.wholeMg}:${a.share}`)
    .join();
  return `${card.id}|${card.spoiled}|${card.rotting}|${amounts}|${card.freshHours}|${card.goneHours}|${card.kid}`;
}
