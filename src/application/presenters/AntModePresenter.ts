import type { Unsubscribe } from '@domain/core/EventBus';
import type { HuntOdds } from '@domain/hunt/HuntBalance';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { FoodKind } from '@domain/world/FoodItem';
import { REGION_NEST } from '@domain/world/Region';
import type { AntTouched } from '../antTouch';
import type { AntModeController } from '../controllers/AntModeController';
import type { PlayerDeed, PlayerEnd, PlayerFought, PlayerInfo, PlayerScent } from '../playerInfo';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface AntModeViewModel {
  /** Whether the player is in an ant. */
  readonly active: boolean;
  readonly name: string;
  /** Where the arrow points: home, out of the nest, or to its stores. */
  readonly goal: 'nest' | 'out' | 'store';
  readonly load: FoodKind | null;
  /** What her key would do here (M9-04), and what she is doing. */
  readonly offer: PlayerDeed;
  readonly doing: PlayerDeed;
  /** She drums the aphids for nothing yet. */
  readonly dry: boolean;
  readonly sniffing: boolean;
  /** The insect she faces (M9-06), and whether she holds it; null: none. */
  readonly foe: PreyKind | null;
  readonly gripping: boolean;
  /** Her chances and her squads', in a word; how a fight ended, for a while. */
  readonly odds: HuntOdds | null;
  readonly helped: boolean;
  readonly fought: PlayerFought;
  /** Her trail home (M9-05); `laid`: it is done, for a while. */
  readonly trail: PlayerScent | 'laid';
  /** What she has just felt or bitten (M9-08). */
  readonly touch: AntTouched | null;
  /** The spider is about, or the alarm calls everyone home. */
  readonly danger: 'spider' | 'alarm' | null;
  /** The mouse is elsewhere: a click goes on. */
  readonly waiting: boolean;
  /** Why the last ride ended, for a while; not when the player left her. */
  readonly ended: Exclude<PlayerEnd, 'left' | 'away'> | null;
}

/** What she met is told this long (real ms). */
const TOUCH_TOLD_MS = 3_200;

const NOTHING: AntModeViewModel = {
  ...{ active: false, name: '', goal: 'nest', load: null, danger: null },
  ...{ offer: 'none', doing: 'none', dry: false, sniffing: false, trail: 'none' },
  ...{ foe: null, gripping: false, odds: null, helped: false, fought: 'none' },
  touch: null,
  ...{ waiting: false, ended: null },
};

/** What the HUD says while the player is in an ant (M9-02): little, for the eye is hers. */
export class AntModePresenter extends Presenter<AntModeViewModel> {
  readonly #port: SimulationPort;
  readonly #controller: AntModeController;
  readonly #toldMs: number;
  readonly #oddsOf: (kind: PreyKind, ants: number) => HuntOdds;
  #name = '';
  #since: number | null = null;
  #endedAt = Number.NEGATIVE_INFINITY;
  #fought: PlayerFought = 'none';
  #foughtAt = Number.NEGATIVE_INFINITY;
  #laidAt = Number.NEGATIVE_INFINITY;
  #touches = 0;
  #touchedAt = Number.NEGATIVE_INFINITY;
  readonly #stops: readonly Unsubscribe[];

  /** `toldMs`: how long the end of a ride or a fight is told (real ms). */
  constructor(
    port: SimulationPort,
    controller: AntModeController,
    toldMs: number,
    oddsOf: (kind: PreyKind, ants: number) => HuntOdds,
  ) {
    super(NOTHING);
    this.#port = port;
    this.#controller = controller;
    this.#toldMs = toldMs;
    this.#oddsOf = oddsOf;
    this.#stops = [
      controller.onChange(() => this.refresh()),
      port.on('TrailLaid', () => {
        // Home with her trail: it is hers when she was laying one till now.
        if (this.getSnapshot().trail === 'laying') {
          this.#laidAt = this.#port.query({ type: 'Time' }).wallMs;
        }
      }),
    ];
  }

  dispose(): void {
    for (const stop of this.#stops) stop();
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
      goal: goalOf(player),
      load: player.load,
      ...{ offer: player.offer, doing: player.doing, dry: player.dry },
      sniffing: this.#controller.sniffing,
      trail: now - this.#laidAt < this.#toldMs ? 'laid' : player.trail,
      ...this.#fight(player, now),
      touch: this.#touched(now),
      danger: this.#danger(),
      waiting: this.#controller.waiting,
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

  #fight({ foe, fought }: PlayerInfo, now: number) {
    if (fought !== this.#fought) {
      this.#fought = fought;
      this.#foughtAt = now;
    }
    const told = now - this.#foughtAt < this.#toldMs;
    return {
      foe: foe?.kind ?? null,
      gripping: foe?.held ?? false,
      odds: foe ? this.#oddsOf(foe.kind, foe.ants) : null,
      helped: (foe?.ants ?? 1) > 1,
      fought: told ? fought : 'none',
    };
  }

  #touched(now: number): AntTouched | null {
    const { touch, touches } = this.#controller;
    if (touches !== this.#touches) {
      this.#touches = touches;
      this.#touchedAt = now;
    }
    return now - this.#touchedAt < TOUCH_TOLD_MS ? touch : null;
  }

  #danger(): AntModeViewModel['danger'] {
    const alarm = this.#port.query({ type: 'Alarm' });
    if (alarm?.spider && !alarm.spider.fleeing) return 'spider';
    return alarm?.leftMs == null ? null : 'alarm';
  }
}

function goalOf({ region, store }: PlayerInfo): AntModeViewModel['goal'] {
  if (region !== REGION_NEST) return 'nest';
  return store ? 'store' : 'out';
}
