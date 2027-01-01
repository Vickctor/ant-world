import type { DomainEvent, DomainEventOf, EventSink } from '../core/DomainEvent';
import type { PreyKind } from '../prey/PreyBalance';
import type { EventTap } from '../sim/EventTap';
import type { SimState } from '../sim/SimState';
import type { MissionTask } from './Mission';
import type { MissionDealer } from './MissionDealer';
import type { MissionLog } from './MissionLog';
import { keptFromSpider } from './onGuard';
import { pointsFor } from './pointAwards';

const NOWHERE: EventSink = { emit: () => {} };

/**
 * Counts the model's events towards the open missions on their way (MS-22a, ADR-0068), as the
 * chronicle's recorder does: so a hunt counts the same live and in a catch-up. The mission
 * itself is finished by the `MissionSystem` at its next look. The upgrade points the other
 * deeds earn are given here too (M5-04).
 */
export class MissionCounter implements EventTap, EventSink {
  readonly #dealer: MissionDealer;
  readonly #next: EventTap;
  #inner: EventSink = NOWHERE;
  #state: SimState | null = null;

  /** `next`: where the events go on to (the chronicle's recorder). */
  constructor(dealer: MissionDealer, next: EventTap) {
    this.#dealer = dealer;
    this.#next = next;
  }

  through(state: SimState, inner: EventSink): EventSink {
    this.#state = state;
    this.#inner = this.#next.through(state, inner);
    return this;
  }

  emit(event: DomainEvent): void {
    const state = this.#state;
    if (state?.missions) {
      this.#count(state.missions, event, keptFromSpider(state));
      const points = pointsFor(event, state);
      if (points > 0) state.missions.earn(points);
    }
    this.#inner.emit(event);
  }

  #count(log: MissionLog, event: DomainEvent, kept: boolean): void {
    if (
      event.type !== 'InsectFought' &&
      event.type !== 'SquadTook' &&
      event.type !== 'SpiderLeft'
    ) {
      return;
    }
    for (let slot = 0; slot < log.slots.length; slot++) {
      const place = log.slots[slot];
      if (!place || place.id === null) continue;
      const { task, goal } = this.#dealer.definition(place.id);
      const more = counted(task, event, kept || place.since !== null);
      if (more > 0) log.move(slot, Math.min(goal, place.count + more), place.since);
    }
  }
}

type Counted = DomainEventOf<'InsectFought' | 'SquadTook' | 'SpiderLeft'>;

/** How much `event` moves `task` on; `kept`: the player kept the ants from the spider. */
function counted(task: MissionTask, event: Counted, kept: boolean): number {
  switch (event.type) {
    // Each bite as it is taken (M5-02g): the card shows the squad's own count go up with it.
    case 'SquadTook':
      return task.by === 'loads' ? 1 : 0;
    case 'SpiderLeft':
      return visitCounts(task, event, kept) ? 1 : 0;
    case 'InsectFought':
      return huntCounts(task, event) ? 1 : 0;
  }
}

/** The golden ground beetle is a ground beetle too: the mission's name takes it in. */
function cousins(asked: PreyKind, prey: PreyKind): boolean {
  return asked === 'beetle' && prey === 'carabus';
}

function visitCounts(
  task: MissionTask,
  { caught, driven }: DomainEventOf<'SpiderLeft'>,
  kept: boolean,
): boolean {
  if (task.by !== 'spider') return false;
  return task.end === 'driven' ? driven : caught === 0 && (kept || driven);
}

function huntCounts(task: MissionTask, event: DomainEventOf<'InsectFought'>): boolean {
  const { prey, outcome, lost } = event;
  switch (task.by) {
    case 'kills':
      if (outcome !== 'killed' || (task.clean && lost > 0)) return false;
      return task.prey === null || task.prey === prey || cousins(task.prey, prey);
    case 'chased':
      if (task.prey !== prey) return false;
      return outcome === 'killed' || outcome === 'torn' || outcome === 'drivenOff';
    case 'spider':
      return prey === 'spider' && outcome === 'killed';
    default:
      return false;
  }
}
