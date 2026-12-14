import type { Caste } from '@domain/colony/Ant';
import type { DepartureCause } from '@domain/colony/Departed';
import type { Unsubscribe } from '@domain/core/EventBus';
import type { SimulationPort } from '../SimulationPort';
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
export class DeparturesPresenter extends Presenter<DeparturesViewModel> {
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
      const ant = port.query({ type: 'Ant', id: event.antId });
      if (!ant) return;
      const notice = {
        key: this.#nextKey++,
        antId: ant.id,
        name: ant.name,
        caste: ant.caste,
        cause: event.cause,
      };
      this.#shown.push({ notice, at: port.query({ type: 'Time' }).wallMs });
      if (this.#shown.length > limits.max) this.#shown.shift();
      this.refresh();
    });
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
