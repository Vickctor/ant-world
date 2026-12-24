import type { WeatherKind } from '../climate/Weather';
import type { WeatherChain } from '../climate/WeatherChain';
import type { Prey } from '../prey/Prey';
import type { PreyHerd } from '../prey/PreyHerd';
import type { SimState } from '../sim/SimState';

/** What the self-closing entrance watches for (content/balance/entrance.ts `auto`). */
export interface WatchParts {
  readonly chain: Pick<WeatherChain, 'forecast'>;
  /** How far (x, z) lies from the nearest way into the nest (mm; M8-04: there may be two). */
  awayMm(x: number, z: number): number;
  /** The spider this near the entrance is a danger to it (mm). */
  readonly spiderNearMm: number;
  /** Whether a spider has walked off, or is on its way out. */
  gone(prey: Prey, worldMs: number): boolean;
}

/**
 * The dangers the self-closing entrance (MS-07b) keeps out: rain now or in the coming hour, as
 * the forecast has it, and the wolf spider near the entrance. While the player is away nobody
 * watches the spider walk: then it counts as near for the whole of its stay.
 */
export class EntranceWatch {
  readonly #parts: WatchParts;
  readonly #next: WeatherKind[] = ['clear'];
  readonly #at = new Float32Array(3);

  constructor(parts: WatchParts) {
    this.#parts = parts;
  }

  /** Rain falls, or the next hour brings it. */
  rainAhead({ weather }: SimState): boolean {
    if (!weather) return false;
    if (weather.kind === 'rain') return true;
    if (weather.slot === null) return false;
    const next = this.#next;
    this.#parts.chain.forecast(weather, next);
    return next[0] === 'rain';
  }

  /** A spider is near the entrance; `away`: one is in the garden at all. */
  spiderNear({ prey, clock }: SimState, away: boolean): boolean {
    if (!prey) return false;
    const now = clock.worldMs;
    for (const item of prey.items) {
      if (item.kind !== 'spider' || this.#parts.gone(item, now)) continue;
      if (away || this.#near(prey, item)) return true;
    }
    return false;
  }

  /** Any danger, rain or the spider. */
  danger(state: SimState, away: boolean): boolean {
    return this.rainAhead(state) || this.spiderNear(state, away);
  }

  #near(herd: PreyHerd, spider: Prey): boolean {
    herd.moves.position(spider.slot, this.#at, 0);
    const { awayMm, spiderNearMm } = this.#parts;
    return awayMm(this.#at[0] ?? 0, this.#at[2] ?? 0) <= spiderNearMm;
  }
}
