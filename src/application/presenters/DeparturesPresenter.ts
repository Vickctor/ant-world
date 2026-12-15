import type { Caste } from '@domain/colony/Ant';
import type { DepartureCause } from '@domain/colony/Departed';
import type { Unsubscribe } from '@domain/core/EventBus';
import type { SimulationPort } from '../SimulationPort';
import type { FamiliarNews } from './AwaySummaryPresenter';
import { Presenter } from './Presenter';

/** A quiet line about an ant the player knew: it died, or walked away. */
export interface DepartureNotice {
  /** Its own key: the same ant is told of once. */
  readonly key: number;
  readonly antId: number;
  readonly name: string;
  readonly caste: Caste;
  readonly cause: DepartureCause;
}

export interface DeparturesViewModel {
  /** Oldest first. */
  readonly notices: readonly DepartureNotice[];
  /** The colony has no ant left (it died out, where it can). */
  readonly ended: boolean;
  /** How long a line shows before it has faded (real ms). */
  readonly showMs: number;
}

/** How long a line shows (real ms), and how many at once. */
export interface NoticeLimits {
  readonly showMs: number;
  readonly max: number;
}

const NONE: readonly DepartureNotice[] = [];

/**
 * The news of the ants the player knew (M2-03, ADR-0035): until the journal comes (M2-06), a
 * quiet line under the colony's card tells when one of them died or left; it fades by itself,
 * and a click opens the ant's card as a memorial. The colony remembers them; the lines
 * themselves are the view's, and are not saved.
 */
export class DeparturesPresenter extends Presenter<DeparturesViewModel> implements FamiliarNews {
  readonly #port: SimulationPort;
  readonly #limits: NoticeLimits;
  readonly #stop: Unsubscribe;
  /** Each line with the wall time it came at. */
  #shown: { readonly notice: DepartureNotice; readonly at: number }[] = [];
  #nextKey = 1;

  constructor(port: SimulationPort, limits: NoticeLimits) {
    super({ notices: NONE, ended: false, showMs: limits.showMs });
    this.#port = port;
    this.#limits = limits;
    this.#stop = port.on('AntDeparted', (event) => {
      if (!event.familiar) return;
      this.#tell(event.antId);
      this.refresh();
    });
  }

  /**
   * Tells of the ants the player knew that died or left while the player was away (M2-06):
   * after the absence's summary is closed, the same quiet lines as live.
   */
  recall(antIds: readonly number[]): void {
    for (const id of antIds) this.#tell(id);
    this.refresh();
  }

  /** A line about remembered ant `id`, if the colony remembers it. */
  #tell(id: number): void {
    const ant = this.#port.query({ type: 'Ant', id });
    if (!ant?.gone) return;
    const notice = {
      key: this.#nextKey++,
      antId: ant.id,
      name: ant.name,
      caste: ant.caste,
      cause: ant.gone.cause,
    };
    this.#shown.push({ notice, at: this.#port.query({ type: 'Time' }).wallMs });
    if (this.#shown.length > this.#limits.max) this.#shown.shift();
  }

  /** Takes line `key` away before it fades. */
  dismiss(key: number): void {
    this.#shown = this.#shown.filter(({ notice }) => notice.key !== key);
    this.refresh();
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(previous: DeparturesViewModel): DeparturesViewModel {
    const now = this.#port.query({ type: 'Time' }).wallMs;
    const before = this.#shown.length;
    this.#shown = this.#shown.filter(({ at }) => now - at < this.#limits.showMs);
    const colony = this.#port.query({ type: 'Colony' });
    const ended = colony !== null && colony.ants.length === 0;
    const same =
      before === this.#shown.length &&
      previous.notices.length === this.#shown.length &&
      previous.notices.every((notice, k) => notice === this.#shown[k]?.notice);
    return {
      notices: same ? previous.notices : this.#shown.map(({ notice }) => notice),
      ended,
      showMs: this.#limits.showMs,
    };
  }
}
