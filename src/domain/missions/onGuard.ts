import type { Guards } from '../guard/Guards';
import { ENTRANCE_POST } from '../guard/Post';
import type { SimState } from '../sim/SimState';

/** A place in the garden (mm). */
interface Place {
  readonly x: number;
  readonly z: number;
}
/** Where the garden's plants stand, by their index. */
type Plants = readonly (Place | undefined)[];

/**
 * Whether a place is guarded now: by a squad sent there, or by the guards of a post the player
 * marked (MS-10), also while they are after the spider. The entrance's guards do not count: nobody
 * chose that place. `aphids`: only a place by the colony's aphids will do. Allocates nothing.
 */
export function onGuard(state: SimState, aphids: boolean, plants: Plants): boolean {
  const { squads } = state;
  if (!squads) return false;
  const reach = squads.guards?.alertMm ?? 0;
  for (const { order } of squads.list) {
    if (order.item !== null || order.prey !== null) continue;
    const near = Math.max(reach, order.radiusMm);
    if (!aphids || byAphids(state, plants, order, near)) return true;
  }
  return squads.guards !== null && postKept(state, squads.guards, aphids, plants);
}

/**
 * How many groups the player keeps out now: the squads and the marked posts with a guard at them,
 * but not the entrance's. Allocates nothing.
 */
export function groupsOut({ squads }: SimState): number {
  if (!squads) return 0;
  let out = squads.list.length;
  for (const post of squads.guards?.posts ?? []) {
    if (post.slot !== ENTRANCE_POST && post.watch.size > 0) out++;
  }
  return out;
}

function postKept(state: SimState, guards: Guards, aphids: boolean, plants: Plants): boolean {
  for (const post of guards.posts) {
    if (post.slot === ENTRANCE_POST || post.watch.size === 0) continue;
    if (!aphids || byAphids(state, plants, post, guards.alertMm)) return true;
  }
  return false;
}

/** Whether a plant with aphids the colony knows stands within `reach` (mm), as the cards say. */
function byAphids(state: SimState, plants: Plants, at: Place, reach: number): boolean {
  for (const herd of state.aphids?.colonies ?? []) {
    const plant = plants[herd.plant];
    if (!herd.known || !plant) continue;
    if (Math.hypot(plant.x - at.x, plant.z - at.z) <= reach) return true;
  }
  return false;
}

/**
 * Whether the player keeps the ants from the spider now: the alarm is on, the entrance is shut,
 * or a guard post is strong enough for it.
 */
export function keptFromSpider({ temporary, squads }: SimState): boolean {
  if (temporary && (temporary.alarmUntil !== null || temporary.seal.shut)) return true;
  return squads?.guards?.strong ?? false;
}

export function spiderHere({ prey }: SimState): boolean {
  for (const { kind } of prey?.items ?? []) if (kind === 'spider') return true;
  return false;
}
