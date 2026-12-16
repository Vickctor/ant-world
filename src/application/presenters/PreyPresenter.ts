import { MS_PER_HOUR } from '@domain/core/units';
import type { FoeRank } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { PreyController } from '../controllers/PreyController';
import type { PreyDoing } from '../preyInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** The picked insect's card, in the whole numbers it shows. */
export interface PreyCardModel {
  readonly id: number;
  readonly kind: PreyKind;
  /** How tough an opponent it is. */
  readonly rank: FoeRank;
  readonly doing: PreyDoing;
  /** Garden hours until it leaves, rounded up; 0: within half an hour. */
  readonly leavesInHours: number;
}

export interface PreyViewModel {
  readonly card: PreyCardModel | null;
}

const NONE: PreyViewModel = { card: null };
const SOON_MS = MS_PER_HOUR / 2;

/** The card of the insect the player clicked in the garden (MS-08, ADR-0065). */
export class PreyPresenter extends Presenter<PreyViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: PreyController;
  readonly #rankOf: (kind: PreyKind) => FoeRank;
  readonly #stop: () => void;

  constructor(
    port: SimulationPort,
    controller: PreyController,
    rankOf: (kind: PreyKind) => FoeRank,
  ) {
    super(NONE);
    this.#port = port;
    this.#controller = controller;
    this.#rankOf = rankOf;
    this.#stop = controller.onChange(() => this.refresh());
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: PreyViewModel): PreyViewModel {
    const id = this.#controller.opened;
    const prey = id === null ? null : this.#port.query({ type: 'Prey', id });
    if (!prey) return NONE;
    const { kind, doing, leftMs } = prey;
    const leavesInHours = leftMs <= SOON_MS ? 0 : Math.ceil(leftMs / MS_PER_HOUR);
    const old = previous.card;
    if (old?.id === id && old.doing === doing && old.leavesInHours === leavesInHours) {
      return previous;
    }
    return { card: { id: prey.id, kind, rank: this.#rankOf(kind), doing, leavesInHours } };
  }
}
