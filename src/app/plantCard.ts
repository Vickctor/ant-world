import { PlantController } from '@application/controllers/PlantController';
import { PlantPresenter } from '@application/presenters/PlantPresenter';
import type { SimulationPort } from '@application/SimulationPort';
import { GARDEN_PATCH } from '@content/blueprints/gardenPatch';

/** The card of the garden plant the player clicked (M4-02b). */
export interface PlantCardParts {
  readonly controller: PlantController;
  readonly presenter: PlantPresenter;
}

/** The card of the garden's plants (M4-02b): their aphids, honeydew and winter eggs. */
export function plantCard(port: SimulationPort): PlantCardParts {
  const controller = new PlantController(GARDEN_PATCH.plants);
  return { controller, presenter: new PlantPresenter(port, controller) };
}
