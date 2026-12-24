import { keptIn } from '../dryWays';
import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';

/**
 * Whether the aphids ant `i` goes for (or tends) are still there, still its job, and not marked
 * to be avoided. In rain only those a covered trail leads to are (M8-02).
 */
export function aphidsWanted(kit: BrainKit, i: number, ctx: BrainContext): boolean {
  const plant = kit.agents.item[i] ?? -1;
  if (!ctx.aphids?.byPlant(plant)) return false;
  const place = kit.places.plants[plant];
  if (ctx.sheltering && (!place || keptIn(ctx, place.x, place.z))) return false;
  if (place && ctx.marks?.covers('avoid', place.x, place.z)) return false;
  // A finder has no job yet.
  const job = kit.agents.job[i] ?? -1;
  return job < 0 || kit.jobs.byId(job) !== null;
}
