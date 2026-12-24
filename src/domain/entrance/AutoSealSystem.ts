import type { EventSink } from '../core/DomainEvent';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { EntranceSeal } from './EntranceSeal';
import type { EntranceWatch } from './EntranceWatch';
import type { RescueDepth } from './RescueDepth';
import { beginRescue } from './rescue';
import { lastRainEnd } from './SealSystem';

export interface AutoSealParts {
  readonly watch: EntranceWatch;
  readonly depth: RescueDepth;
  /** Dug open this long after the last rain (content/balance/entrance.ts). */
  readonly autoOpenMs: number;
  /** How long a garden hour of weather is (ms). */
  readonly hourMs: number;
  /** A time step longer than this is an absence's. */
  readonly awayStepMs: number;
}

/**
 * The self-closing entrance (MS-07b): once the upgrade is built and the player has not switched
 * it off, the colony closes the entrance when rain falls or comes within the hour, or the spider
 * is near it; when rain comes and young lie where the water reaches, it carries them down too.
 * It digs the entrance open an hour after the rain, or as soon as the spider is gone. One the
 * player opened in the danger it leaves open until the danger is over. Also notes the first
 * sealing against rain, which opens the upgrade. Runs before `SealSystem`.
 */
export class AutoSealSystem implements SimSystem {
  readonly id = 'autoSeal';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: AutoSealParts;

  constructor(parts: AutoSealParts) {
    this.#parts = parts;
  }

  update({ state, events, dtSim }: SystemContext): void {
    const { temporary, colony } = state;
    if (!temporary || !colony) return;
    const { seal } = temporary;
    const rain = this.#parts.watch.rainAhead(state);
    if (rain && seal.phase === 'sealed') seal.markRainSealed();
    this.#spring(state, seal);
    if (!colony.projects.done('autoSeal') || seal.autoOff) return;
    const away = dtSim > this.#parts.awayStepMs;
    if (rain || this.#parts.watch.spiderNear(state, away)) this.#guard(state, seal, rain, events);
    else if (!temporary.rules.holdsSeal) this.#clear(state, seal);
  }

  /** Closed for the winter (M10-02), it is dug open when the spring comes. */
  #spring({ season, clock }: SimState, seal: EntranceSeal): void {
    if (!seal.forWinter || seal.phase !== 'sealed') return;
    const at = season?.seasonAt(clock.worldMs);
    if (at === 'autumn' || at === 'winter') return;
    seal.forWinter = false;
    seal.enter('opening', clock.worldMs);
  }

  /** A danger: the colony closes the entrance, and with rain coming rescues the young. */
  #guard(state: SimState, seal: EntranceSeal, rain: boolean, events: EventSink): void {
    const reopening = seal.phase === 'opening' && seal.byColony;
    if ((seal.phase !== 'open' && !reopening) || seal.heldOff) return;
    seal.enter('closing', state.clock.worldMs, true);
    events.emit({ type: 'EntranceClosingByItself', reason: rain ? 'rain' : 'spider' });
    const { colony, zones } = state;
    if (!rain || !colony || !zones || state.temporary?.rescue) return;
    const burst = state.weather?.burstAhead ?? false;
    if (this.#parts.depth.inReach(colony.brood, zones.list, burst)) {
      beginRescue(state, this.#parts.depth, true, events);
    }
  }

  /** No danger: one the colony closed it digs open, an hour after the rain if it rained. */
  #clear({ weather, clock }: SimState, seal: EntranceSeal): void {
    seal.heldOff = false;
    if (!seal.byColony || seal.phase !== 'sealed') return;
    const now = clock.worldMs;
    const dry = lastRainEnd(seal.sinceMs, weather, now, this.#parts.hourMs);
    if (dry === null) return;
    const at = dry === Number.NEGATIVE_INFINITY ? now : dry + this.#parts.autoOpenMs;
    if (now >= at) seal.enter('opening', Math.max(seal.sinceMs, at), true);
  }
}
