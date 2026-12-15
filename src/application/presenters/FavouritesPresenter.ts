import type { FavouriteInfo, FavouritesInfo } from '../queries/queenAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface FavouritesViewModel {
  /** The living favourites in the order they joined; empty without any. */
  readonly ants: readonly FavouriteInfo[];
  readonly max: number;
}

const NONE: FavouritesViewModel = { ants: [], max: 0 };

/**
 * The player's favourites on the colony's card (M2-07d, ADR-0044): up to five starred ants; a
 * click finds and follows one.
 */
export class FavouritesPresenter extends Presenter<FavouritesViewModel> {
  readonly #port: SimulationPort;
  #info: FavouritesInfo | null = null;

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  protected compute(previous: FavouritesViewModel): FavouritesViewModel {
    const info = this.#port.query({ type: 'Favourites' });
    if (!info) return NONE;
    if (info === this.#info) return previous;
    this.#info = info;
    return { ants: info.ants, max: info.max };
  }
}
