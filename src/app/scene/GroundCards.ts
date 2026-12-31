import type { FoodController } from '@application/controllers/FoodController';
import type { PlantController } from '@application/controllers/PlantController';
import type { ThingController, ThingKind } from '@application/controllers/ThingController';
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
export type GroundScene = Pick<GameScene, 'pickGround' | 'pickThing' | 'pickPlant'>;

/**
 * Clicks on the forest floor (M4-02b, M5-02e, ADR-0091): a dandelion's stalk standing in front,
 * then a piece of food, a dandelion's rosette or a forest thing opens its card, in that order, and
 * one card at a time.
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
    const stalk = free && plants ? scene.pickPlant(ndcX, ndcY) : -1;
    const piece = point && food && stalk < 0 ? food.at(x, z) : -1;
    const plant = stalk >= 0 || piece >= 0 ? stalk : this.#rosette(point);
    const none = free && things && piece < 0 && plant < 0;
    const thing = none ? scene.pickThing(ndcX, ndcY, true) : null;
    this.#show(piece >= 0 ? [x, z] : null, plant, thing);
  }

  /** Opens the one card found, the food's at `foodAt`, and closes the others. */
  #show(foodAt: [number, number] | null, plant: number, thing: ThingKind | null): void {
    const { food, plants, things } = this.#c;
    if (foodAt) food?.openAt(foodAt[0], foodAt[1]);
    else food?.close();
    if (plant >= 0) plants?.open(plant);
    else plants?.close();
    if (thing) things?.open(thing);
    else things?.close();
  }

  /** The plant whose rosette covers the ground point, or −1. */
  #rosette(point: Float32Array | null): number {
    const plants = this.#c.plants;
    return point && plants ? plants.at(point[0] ?? 0, point[1] ?? 0) : -1;
  }

  /** Whether a card would open under the pointer. */
  over(scene: GroundScene, ndcX: number, ndcY: number): boolean {
    const { food, plants, things } = this.#c;
    if (plants && scene.pickPlant(ndcX, ndcY) >= 0) return true;
    const point = scene.pickGround(ndcX, ndcY);
    if (point && food && food.at(point[0] ?? 0, point[1] ?? 0) >= 0) return true;
    if (point && plants && plants.at(point[0] ?? 0, point[1] ?? 0) >= 0) return true;
    return things !== undefined && scene.pickThing(ndcX, ndcY) !== null;
  }
}
