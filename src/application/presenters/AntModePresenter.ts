import type { FoodKind } from '@domain/world/FoodItem';
import { REGION_NEST } from '@domain/world/Region';
import type { AntModeController } from '../controllers/AntModeController';
import type { PlayerEnd } from '../playerInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface AntModeViewModel {
  /** Whether the player is in an ant. */
  readonly active: boolean;
  readonly name: string;
  /** She is in the nest: the way shown is the way out. */
  readonly inside: boolean;
  readonly load: FoodKind | null;
  /** The spider is about, or the alarm calls everyone home. */
  readonly danger: 'spider' | 'alarm' | null;
  /** The mouse is elsewhere: a click goes on. */
  readonly waiting: boolean;
  /** The keys, told at the start of a ride. */
  readonly keys: boolean;
  /** Why the last ride ended, for a while; not when the player left her. */
  readonly ended: Exclude<PlayerEnd, 'left' | 'away'> | null;
}

const NOTHING: AntModeViewModel = {
  ...{ active: false, name: '', inside: false, load: null, danger: null },
  ...{ waiting: false, keys: false, ended: null },
};

/** What the HUD says while the player is in an ant (M9-02): little, for the eye is hers. */
export class AntModePresenter extends Presenter<AntModeViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: AntModeController;
  readonly #toldMs: number;
  #name = '';
  #since: number | null = null;
  #endedAt = Number.NEGATIVE_INFINITY;
  readonly #stop: () => void;

  /** `toldMs`: how long the keys and the end of a ride are told (real ms). */
  constructor(port: SimulationPort, controller: AntModeController, toldMs: number) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#toldMs = toldMs;
    this.#stop = controller.onChange(() => this.refresh());
  }

  dispose(): void {
    this.#stop();
  }

  protected compute(): AntModeViewModel {
    const player = this.#controller.player;
    const now = this.#port.query({ type: 'Time' }).wallMs;
    if (!player || player.antId === null) return this.#over(player?.ended ?? null, now);
    if (this.#since === null) {
      this.#since = now;
      this.#name = this.#port.query({ type: 'Ant', id: player.antId })?.name ?? '';
    }
    return {
      active: true,
      name: this.#name,
      inside: player.region === REGION_NEST,
      load: player.load,
      danger: this.#danger(),
      waiting: this.#controller.waiting,
      keys: now - this.#since < this.#toldMs,
      ended: null,
    };
  }

  #over(ended: PlayerEnd | null, now: number): AntModeViewModel {
    if (this.#since !== null) {
      this.#since = null;
      this.#endedAt = now;
    }
    const told = now - this.#endedAt < this.#toldMs;
    if (!told || (ended !== 'died' && ended !== 'hurt')) return NOTHING;
    return { ...NOTHING, name: this.#name, ended };
  }

  #danger(): AntModeViewModel['danger'] {
    const alarm = this.#port.query({ type: 'Alarm' });
    if (alarm?.spider && !alarm.spider.fleeing) return 'spider';
    return alarm?.leftMs == null ? null : 'alarm';
  }
}
