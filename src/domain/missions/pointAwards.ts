import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import type { DomainEvent } from '../core/DomainEvent';
import type { SimState } from '../sim/SimState';

const FROM = UPGRADE_BALANCE.pointsFrom;

/**
 * The upgrade points `event` earns besides the missions' (M5-04, ADR-0094): a new stamp, every
 * fifth observation, a hunt that killed its insect, the spider driven out of the garden. Counted
 * on the model's events, so the same live and in a catch-up.
 */
export function pointsFor(event: DomainEvent, state: SimState): number {
  switch (event.type) {
    case 'StampEarned':
      return FROM.stamp;
    case 'ObservationMade': {
      const made = state.observations?.made.length ?? 0;
      return made > 0 && made % FROM.observationsPerPoint === 0 ? 1 : 0;
    }
    case 'HuntEnded':
      return event.prey !== null && event.outcome === 'killed' ? FROM.hunt : 0;
    case 'SpiderLeft':
      return event.driven ? FROM.spider : 0;
    default:
      return 0;
  }
}
