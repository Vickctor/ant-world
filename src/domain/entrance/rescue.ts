import { NO_SITE } from '../colony/Brood';
import type { EventSink } from '../core/DomainEvent';
import type { SimState } from '../sim/SimState';
import { BroodRescue } from './BroodRescue';
import type { RescueDepth } from './RescueDepth';

/**
 * Begins the rescue of the young (MS-07b): every stage belongs in the deepest safe chamber
 * from now on. False when one is under way already, or the nest has no chamber.
 */
export function beginRescue(
  state: SimState,
  depth: RescueDepth,
  byColony: boolean,
  events: EventSink,
): boolean {
  const { temporary, colony, zones, clock, weather } = state;
  if (!temporary || !colony || !zones || temporary.rescue) return false;
  const to = depth.target(zones.list, weather?.burstAhead ?? false);
  if (to === NO_SITE) return false;
  const rescue = BroodRescue.of(colony.brood, to, clock.worldMs, byColony);
  rescue.hold(colony.brood);
  temporary.rescue = rescue;
  events.emit({ type: 'BroodRescueBegan', to, byColony });
  return true;
}

/** Ends the rescue: each stage belongs where it did before, and the nurses carry it back. */
export function endRescue(state: SimState, events: EventSink): boolean {
  const { temporary, colony } = state;
  const rescue = temporary?.rescue;
  if (!temporary || !rescue) return false;
  if (colony) rescue.restore(colony.brood);
  temporary.rescue = null;
  events.emit({ type: 'BroodRescueEnded' });
  return true;
}
