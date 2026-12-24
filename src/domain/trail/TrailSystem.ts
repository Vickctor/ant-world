import type { WeatherKind } from '../climate/Weather';
import type { EventSink } from '../core/DomainEvent';
import { trailLifeFactor } from '../projects/upgradeEffects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SquadRecruits } from '../squad/SquadRecruits';
import type { Trail } from './Trail';
import type { Trails } from './Trails';

/** How the trails are laid and lost (content/balance/directives.ts). */
export interface TrailCare {
  /** How many free ants lay a trail, at most. */
  readonly layers: number;
  /** How long a trail's smell lasts on the average, dry and in rain (ms). */
  readonly lifeMs: number;
  readonly rainLifeMs: number;
  /** Fainter than this it is gone. */
  readonly goneAt: number;
}

/**
 * Looks after the player's trails (MS-06, ADR-0070): sends free ants to lay the drawn ones, and
 * lets the laid ones fade, quickly in rain, until they are gone. It runs while the player is
 * away too. Before the work, which reads them.
 */
export class TrailSystem implements SimSystem {
  readonly id = 'trails';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #care: TrailCare;
  readonly #rain: readonly WeatherKind[];
  readonly #recruits: SquadRecruits;

  constructor(care: TrailCare, rain: readonly WeatherKind[], recruits: SquadRecruits) {
    this.#care = care;
    this.#rain = rain;
    this.#recruits = recruits;
  }

  update({ state, events, dtSim }: SystemContext): void {
    const { trails, weather } = state;
    if (!trails || trails.list.length === 0) return;
    const raining = weather !== null && this.#rain.includes(weather.kind);
    for (let k = 0; k < trails.list.length; ) {
      const trail = trails.list[k];
      if (!trail) return;
      keepLayers(state, trails, trail);
      if (trail.laid) this.#fade(state, trail, dtSim, raining, events);
      else if (trail.layers.length === 0) {
        trails.send(trail, this.#recruits.pick(state, this.#care.layers));
      }
      // One that faded away has left its place to the next.
      if (trails.list[k] === trail) k++;
    }
  }

  #fade(state: SimState, trail: Trail, ms: number, raining: boolean, events: EventSink): void {
    const trails = state.trails;
    if (!trails) return;
    const { lifeMs, rainLifeMs, goneAt } = this.#care;
    // A lasting trail keeps longer in the dry; the rain washes it off all the same (M5-04).
    // A roof keeps the rain off (M8-02).
    const dryLifeMs = lifeMs * trailLifeFactor(state.colony?.projects);
    trail.fade(ms, raining ? rainLifeMs : dryLifeMs, dryLifeMs);
    trail.keepUnderRoof(goneAt);
    if (trail.strength >= goneAt) return;
    trails.end(trail);
    events.emit({ type: 'TrailEnded', slot: trail.slot, reason: raining ? 'washed' : 'faded' });
  }
}

/** Those who died, were hurt or were frightened lay it no more. */
function keepLayers({ colony, squads }: SimState, trails: Trails, trail: Trail): void {
  for (let k = trail.layers.length - 1; k >= 0; k--) {
    const ant = trail.layers[k] ?? 0;
    if (!colony?.population.byId(ant) || squads?.has(ant)) trails.drop(ant);
  }
}
