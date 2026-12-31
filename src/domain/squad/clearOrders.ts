import type { EventSink } from '../core/DomainEvent';
import type { SimState } from '../sim/SimState';
import type { Spot } from './AntsAt';

/** What stood at `spot` is gone: the squads sent to it are done, and a mark right on it goes too. */
export function clearOrders({ squads, marks }: SimState, { x, z }: Spot, events: EventSink): void {
  for (const squad of [...(squads?.list ?? [])]) {
    const { order, slot, loads } = squad;
    if (order.prey !== null || order.item !== null || order.x !== x || order.z !== z) continue;
    events.emit({ type: 'SquadEnded', slot, reason: 'done', loads });
    squads?.end(squad);
  }
  for (const mark of [...(marks?.marks ?? [])]) {
    if (mark.kind === 'avoid' && mark.x === x && mark.z === z) marks?.remove(mark.id);
  }
}
