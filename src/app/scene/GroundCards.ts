import type { FoodController } from '@application/controllers/FoodController';
import type { PlantController } from '@application/controllers/PlantController';
import type { ThingController } from '@application/controllers/ThingController';
import type { GameScene } from './GameScene';

/** The cards of what is on the forest floor; each is left out where the game has none. */
export interface GroundCardControllers {
  /** A piece of food the colony has seen (M5-02e). */
  readonly food?: FoodController;
  /** A dandelion (M4-02b). */
  readonly plants?: PlantController;
  /** A tree, a stone, a mushroom (M5-02e). */
  readonly things?: ThingController;
}

/** What the scene tells about a point of it. */
export type GroundScene = Pick<GameScene, 'pickGround' | 'pickThing'>;

/**
 * Clicks on the forest floor (M4-02b, M5-02e, ADR-0091): a piece of food, a dandelion or a forest
 * thing opens its card, in that order, and one card at a time.
 */
export class GroundCards {
  readonly #c: GroundCardControllers;

  constructor(controllers: GroundCardControllers) {
    this.#c = controllers;
  }

  /** Opens the card of what is under the pointer, if `free` (nothing else was hit there). */
  open(scene: GroundScene, ndcX: number, ndcY: number, free: boolean): void {
    const { food, plants, things } = this.#c;
    const point = free ? scene.pickGround(ndcX, ndcY) : null;
    const x = point?.[0] ?? 0;
    const z = point?.[1] ?? 0;
    const piece = point && food ? food.at(x, z) : -1;
    const plant = point && plants && piece < 0 ? plants.at(x, z) : -1;
    const thing = free && things && piece < 0 && plant < 0 ? scene.pickThing(ndcX, ndcY) : null;
    if (piece >= 0) food?.openAt(x, z);
    else food?.close();
    if (plant >= 0) plants?.openAt(x, z);
    else plants?.close();
    if (thing) things?.open(thing);
    else things?.close();
  }

  /** Whether a card would open under the pointer. */
  over(scene: GroundScene, ndcX: number, ndcY: number): boolean {
    const { food, plants, things } = this.#c;
    const point = scene.pickGround(ndcX, ndcY);
    if (point && food && food.at(point[0] ?? 0, point[1] ?? 0) >= 0) return true;
    if (point && plants && plants.at(point[0] ?? 0, point[1] ?? 0) >= 0) return true;
    return things !== undefined && scene.pickThing(ndcX, ndcY) !== null;
  }
}
