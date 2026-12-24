import type { Unsubscribe } from '@domain/core/EventBus';
import { MISSION_KINDS, type MissionKind } from '@domain/missions/Mission';
import type { DoneMission } from '@domain/missions/MissionLog';
import type { ChainInfo } from '../queries/chainAnswers';
import type { MissionPlaceInfo, MissionsInfo } from '../queries/missionAnswers';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface MissionPlace extends MissionPlaceInfo {
  readonly slot: number;
  readonly kind: MissionKind;
}

/** Why the last swap was refused: too soon after the one before, or no other fits now. */
export type MissionSwapRefusal = 'soon' | 'none';

export interface MissionsViewModel {
  /** The three places; empty without a colony. */
  readonly places: readonly MissionPlace[];
  /** The latest done ones, newest first, with whether the player has seen it yet. */
  readonly recent: readonly (DoneMission & { readonly fresh: boolean })[];
  readonly done: number;
  /** Done missions not seen yet (the book button's dot). */
  readonly unseen: number;
  /** Garden minutes until the next swap; 0: free now. */
  readonly swapMin: number;
  readonly points: number;
  readonly refusal: MissionSwapRefusal | null;
  /** The great missions (M10-07); empty without a colony. */
  readonly chain: ChainInfo;
}

const NONE: MissionsViewModel = {
  places: [],
  recent: [],
  done: 0,
  unseen: 0,
  swapMin: 0,
  points: 0,
  refusal: null,
  chain: { open: [], done: 0, total: 0 },
};

/**
 * The field journal's missions page (MS-22a, ADR-0068): the three goals with how far they are
 * and what they give, the latest done ones, and the swap. Reading the page tells the model, so
 * the book button's dot goes.
 */
export class MissionsPresenter extends Presenter<MissionsViewModel> {
  readonly #port: SimulationPort;
  readonly #stop: Unsubscribe;
  #info: MissionsInfo | null = null;
  #refusal: MissionSwapRefusal | null = null;

  constructor(port: SimulationPort) {
    super(NONE);
    this.#port = port;
    this.#stop = port.on('CommandRejected', (event) => {
      if (event.command !== 'SwapMission') return;
      this.#refusal = event.reason === 'too-many' ? 'soon' : 'none';
      this.#info = null;
      this.refresh();
    });
  }

  /** The player reads the page: the done missions are not new any more. */
  see(): void {
    if (this.getSnapshot().unseen > 0) this.#port.send({ type: 'SeeMissions' });
  }

  /** The player asks for another mission in place `slot`. */
  swap(slot: number): void {
    this.#refusal = null;
    this.#info = null;
    this.#port.send({ type: 'SwapMission', slot });
    this.refresh();
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: MissionsViewModel): MissionsViewModel {
    const info = this.#port.query({ type: 'Missions' });
    if (!info) return NONE;
    if (info === this.#info) return previous;
    this.#info = info;
    const freshFrom = info.recent.length - info.freshRecent;
    return {
      places: info.places.map((place, slot) => ({
        ...place,
        slot,
        kind: MISSION_KINDS[slot] ?? 'hunt',
      })),
      recent: info.recent.map((done, k) => ({ ...done, fresh: k >= freshFrom })).reverse(),
      done: info.done,
      unseen: info.unseen,
      swapMin: info.swapMin,
      points: info.points,
      refusal: this.#refusal,
      chain: info.chain,
    };
  }
}
