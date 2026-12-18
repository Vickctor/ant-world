import { FoodController } from '@application/controllers/FoodController';
import { PlantController } from '@application/controllers/PlantController';
import { ThingController } from '@application/controllers/ThingController';
import { FoodPresenter } from '@application/presenters/FoodPresenter';
import { PlantPresenter } from '@application/presenters/PlantPresenter';
import { ThingPresenter } from '@application/presenters/ThingPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOREST } from '@content/blueprints/forest';

/**
 * The cards of what lies on the forest floor: a dandelion's aphids (M4-02b), a piece of food and
 * what is left of it, and what a forest thing is (M5-02e, ADR-0091).
 */
export interface GroundCardParts {
  readonly plant: { readonly controller: PlantController; readonly presenter: PlantPresenter };
  readonly food: { readonly controller: FoodController; readonly presenter: FoodPresenter };
  readonly thing: { readonly controller: ThingController; readonly presenter: ThingPresenter };
}

export function groundCards(port: SimulationPort): GroundCardParts {
  const plants = new PlantController(FOREST.plants);
  const food = new FoodController(port, DIRECTIVES_BALANCE.squads.foodReachMm);
  const things = new ThingController();
  return {
    plant: { controller: plants, presenter: new PlantPresenter(port, plants) },
    food: { controller: food, presenter: new FoodPresenter(port, food) },
    thing: { controller: things, presenter: new ThingPresenter(port, things) },
  };
}
