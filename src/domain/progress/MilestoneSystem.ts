import { STAGE_PUPA } from '../colony/Brood';
import type { Colony } from '../colony/Colony';
import { MS_PER_DAY } from '../core/units';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { FoodKind } from '../world/FoodItem';
import type { MilestoneTracker } from './MilestoneTracker';
import type { StampCondition, StampDefinition } from './Stamp';

/** What a stamp's condition is checked against in one run. */
export interface StampFacts {
  state: SimState;
  tracker: MilestoneTracker;
  colony: Colony;
  /** A rain the colony lived through ended in this run. */
  rainEnded: boolean;
}

/**
 * Gives the colony its stamps (M2-07, ADR-0041). Every second, and in every step of a catch-up
 * or a rest alike, it looks at the colony and the garden and stamps each first that has come
 * about since; the stamp carries the garden's time of that step. Most conditions are the
 * model's own state (the young, the record, the aphids the scouts know, the garden's clock);
 * the foods tasted come from the colony's work, and a rain is remembered until it ends.
 */
export class MilestoneSystem implements SimSystem {
  readonly id = 'milestones';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #book: readonly StampDefinition[];
  /** Filled anew in every run (no allocation on the tick's path). */
  #facts: StampFacts | null = null;

  constructor(book: readonly StampDefinition[]) {
    this.#book = book;
  }

  update(context: SystemContext): void {
    const { state, events } = context;
    const tracker = state.progress;
    const colony = state.colony;
    if (!tracker || !colony || colony.population.size === 0) return;
    const worldMs = state.clock.worldMs;
    tracker.begin(worldMs);
    const raining = state.weather?.kind === 'rain';
    const rainEnded = tracker.raining && !raining && colony.workers > 0;
    tracker.raining = raining;
    const facts = this.#factsFor(state, tracker, colony);
    facts.rainEnded = rainEnded;
    for (const stamp of this.#book) {
      if (!tracker.has(stamp.id) && stampHolds(stamp.when, facts)) {
        tracker.earn(stamp.id, worldMs, events);
      }
    }
  }

  #factsFor(state: SimState, tracker: MilestoneTracker, colony: Colony): StampFacts {
    if (this.#facts === null) {
      this.#facts = { state, tracker, colony, rainEnded: false };
      return this.#facts;
    }
    const facts = this.#facts;
    facts.state = state;
    facts.tracker = tracker;
    facts.colony = colony;
    return facts;
  }
}

/** Whether `when` has come about. */
export function stampHolds(when: StampCondition, facts: StampFacts): boolean {
  const { brood, record } = facts.colony;
  switch (when.kind) {
    case 'laid':
      return brood.total > 0 || record.hatched > 0;
    case 'pupated':
      return brood.count(STAGE_PUPA) > 0 || record.hatched > 0;
    case 'hatched':
      return record.hatched > 0;
    case 'flown':
      return (facts.state.flight?.results.length ?? 0) > 0;
    case 'workers':
      return record.peakWorkers >= when.count;
    case 'aphids':
      return anyKnown(facts.state);
    case 'tasted':
      return tastedAny(facts.tracker, when.food);
    case 'rainOver':
      return facts.rainEnded;
    case 'gardenDays': {
      const since = facts.tracker.sinceWorldMs;
      return since !== null && facts.state.clock.worldMs - since >= when.days * MS_PER_DAY;
    }
    case 'observed':
      return (facts.state.observations?.made.length ?? 0) >= when.count;
  }
}

function tastedAny(tracker: MilestoneTracker, food: FoodKind | readonly FoodKind[]): boolean {
  if (typeof food === 'string') return tracker.tasted(food);
  for (const kind of food) if (tracker.tasted(kind)) return true;
  return false;
}

function anyKnown(state: SimState): boolean {
  const herds = state.aphids?.colonies;
  if (!herds) return false;
  for (const herd of herds) if (herd.known) return true;
  return false;
}
