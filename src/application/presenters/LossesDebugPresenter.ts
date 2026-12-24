import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { SelectionController } from '../controllers/SelectionController';
import type { LossesInfo, SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface LossesDebugViewModel {
  readonly difficulty: DifficultyId;
  /** Null without a colony. */
  readonly losses: LossesInfo | null;
  /** The picked ant, alive: the one the panel can age. */
  readonly selected: number | null;
}

/** The debug panel's group on hunger, thirst and the dead (M2-03). */
export class LossesDebugPresenter extends Presenter<LossesDebugViewModel> {
  readonly #port: SimulationPort;
  readonly #selection: SelectionController;

  constructor(port: SimulationPort, selection: SelectionController) {
    super(LossesDebugPresenter.#build(port, selection));
    this.#port = port;
    this.#selection = selection;
  }

  protected compute(): LossesDebugViewModel {
    return LossesDebugPresenter.#build(this.#port, this.#selection);
  }

  static #build(port: SimulationPort, selection: SelectionController): LossesDebugViewModel {
    const losses = port.query({ type: 'Losses' });
    const id = selection.selected;
    const alive = id !== null && port.query({ type: 'Ant', id })?.gone === null;
    return {
      difficulty: port.query({ type: 'Game' }).difficulty,
      losses,
      selected: alive ? id : null,
    };
  }
}
