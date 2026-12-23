import type { EventSink } from '../../core/DomainEvent';
import type { AphidColonies, AphidColony } from '../../world/AphidColony';
import type { FoodItem } from '../../world/FoodItem';
import type { DemandPlanner } from '../DemandPlanner';
import type { Job, JobBoard } from '../JobBoard';

/** The colony learns of `item`, unless it knows already: a place at it for every hauler. */
export function foodNews(
  jobs: JobBoard,
  planner: Pick<DemandPlanner, 'slotsFor'>,
  item: FoodItem,
  events: EventSink,
): Job {
  const known = jobs.find('haul', item.id);
  if (known) return known;
  events.emit({ type: 'FoodFound', id: item.id, kind: item.kind });
  return jobs.post('haul', item.id, planner.slotsFor(item));
}

/** The colony learns of the aphids `herd`; false when it knew them. */
export function aphidNews(herd: AphidColony, aphids: AphidColonies, events: EventSink): boolean {
  if (herd.known) return false;
  herd.discover();
  aphids.touch();
  events.emit({ type: 'AphidsFound', plant: herd.plant });
  return true;
}
