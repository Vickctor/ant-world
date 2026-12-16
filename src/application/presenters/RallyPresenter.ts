import type { Unsubscribe } from '@domain/core/EventBus';
import type { RallyEndReason } from '@domain/rally/RallyCall';
import type { RejectionCode } from '@domain/sim/Command';
import type { FoodKind } from '@domain/world/FoodItem';
import type { RallyController } from '../controllers/RallyController';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

/** What a rally is for: a kind of food, or just a place. */
export type RallyTarget = FoodKind | 'place';

export interface RallyViewModel {
  /** False without a colony: the panel stays away. */
  readonly available: boolean;
  /** The next click on the garden is the rally's place. */
  readonly armed: boolean;
  /** What the planned rally is for; null while none is planned. */
  readonly planned: RallyTarget | null;
  /** How many ants can be called, and how many would go. */
  readonly free: number;
  readonly count: number;
  /** The weather or the midday rest keeps the ants in. */
  readonly sheltering: boolean;
  /** The running rally: what for, its ants, what they took, whole garden minutes left. */
  readonly running: RallyTarget | null;
  readonly ants: number;
  readonly loads: number;
  readonly minutesLeft: number;
  /** Why the last one ended, told for a while, and what it took. */
  readonly ended: RallyEndReason | null;
  readonly endedLoads: number;
  /** The last call the model refused, until the next plan. */
  readonly rejection: RejectionCode | null;
}

const NOTHING: RallyViewModel = {
  available: false,
  armed: false,
  planned: null,
  free: 0,
  count: 0,
  sheltering: false,
  running: null,
  ants: 0,
  loads: 0,
  minutesLeft: 0,
  ended: null,
  endedLoads: 0,
  rejection: null,
};
const MS_PER_MINUTE = 60_000;

/** The rally's panel (MS-05, ADR-0063): planning one, the one that runs, and how it ended. */
export class RallyPresenter extends Presenter<RallyViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: RallyController;
  readonly #toldMs: number;
  readonly #stops: readonly Unsubscribe[];
  #ended: { reason: RallyEndReason; loads: number; at: number } | null = null;
  #rejection: RejectionCode | null = null;

  /** `toldMs`: how long the end of a rally is told (real ms). */
  constructor(port: SimulationPort, controller: RallyController, toldMs: number) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#toldMs = toldMs;
    this.#stops = [
      port.on('RallyEnded', ({ reason, loads }) => {
        this.#ended = { reason, loads, at: port.query({ type: 'Time' }).wallMs };
      }),
      port.on('CommandRejected', ({ command, reason }) => {
        if (command === 'CallRally') this.#rejection = reason;
      }),
      controller.onChange(() => {
        if (controller.armed || controller.draft) {
          this.#ended = null;
          this.#rejection = null;
        }
        this.refresh();
      }),
    ];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
  }

  protected compute(): RallyViewModel {
    const info = this.#port.query({ type: 'Rally' });
    if (!info) return NOTHING;
    const { armed, draft, count } = this.#controller;
    const { running, free, sheltering } = info;
    const ended = this.#told();
    return {
      available: true,
      armed,
      planned: draft && (draft.food ?? 'place'),
      free,
      count: Math.min(count, free),
      sheltering,
      running: running && (running.food ?? 'place'),
      ants: running?.ants ?? 0,
      loads: running?.loads ?? 0,
      minutesLeft: Math.ceil((running?.leftMs ?? 0) / MS_PER_MINUTE),
      ended: ended?.reason ?? null,
      endedLoads: ended?.loads ?? 0,
      rejection: this.#rejection,
    };
  }

  #told() {
    const ended = this.#ended;
    if (!ended) return null;
    if (this.#port.query({ type: 'Time' }).wallMs - ended.at < this.#toldMs) return ended;
    this.#ended = null;
    return null;
  }
}
