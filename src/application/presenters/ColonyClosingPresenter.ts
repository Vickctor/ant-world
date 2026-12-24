import type { ColonyLifeInfo } from '../queries/journalAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The colony's closing page (M2-06): its life in brief, once no ant is left; null before. */
export interface ColonyClosingViewModel {
  readonly life: ColonyLifeInfo | null;
}

const NONE: ColonyClosingViewModel = { life: null };

/**
 * The closing page of a colony that died out (M2-06, ADR-0038): its name, the days it lived,
 * the most workers it had, how many hatched, and the ants the player knew. Nothing changes
 * once it has ended, so the page is built once.
 */
export class ColonyClosingPresenter extends Presenter<ColonyClosingViewModel> {
  readonly #port: SimulationPort;

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
  }

  protected compute(previous: ColonyClosingViewModel): ColonyClosingViewModel {
    if (previous.life) return previous;
    const life = this.#port.query({ type: 'ColonyLife' });
    return life && (life.ended || life.queenless) ? { life } : previous;
  }
}
