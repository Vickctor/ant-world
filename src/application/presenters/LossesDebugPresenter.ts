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
    super(LossesDebugPresenter.#build(port, selection, null));
    this.#port = port;
    this.#selection = selection;
  }

  protected compute(previous: LossesDebugViewModel): LossesDebugViewModel {
    return LossesDebugPresenter.#build(this.#port, this.#selection, previous);
  }

  static #build(
    port: SimulationPort,
    selection: SelectionController,
    previous: LossesDebugViewModel | null,
  ): LossesDebugViewModel {
    const losses = port.query({ type: 'Losses' });
    const id = selection.selected;
    const alive = id !== null && port.query({ type: 'Ant', id })?.gone === null;
    return {
      difficulty: port.query({ type: 'Game' }).difficulty,
      losses:
        losses && previous?.losses && sameLosses(losses, previous.losses)
          ? previous.losses
          : losses,
      selected: alive ? id : null,
    };
  }
}

function sameLosses(a: LossesInfo, b: LossesInfo): boolean {
  return (
    a.hunger.days === b.hunger.days &&
    a.thirst.days === b.thirst.days &&
    a.pace === b.pace &&
    a.queenCondition === b.queenCondition &&
    a.bodies === b.bodies &&
    a.bodiesInNest === b.bodiesInNest &&
    a.remembered === b.remembered
  );
}
