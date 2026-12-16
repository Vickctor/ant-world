import type { BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';

/**
 * Whether the aphids ant `i` goes for (or tends) are still there, still its job, and not marked
 * to be avoided. Nothing is while it rains.
 */
export function aphidsWanted(kit: BrainKit, i: number, ctx: BrainContext): boolean {
  if (ctx.sheltering) return false;
  const plant = kit.agents.item[i] ?? -1;
  if (!ctx.aphids?.byPlant(plant)) return false;
  const place = kit.places.plants[plant];
  if (place && ctx.marks?.covers('avoid', place.x, place.z)) return false;
  // A finder has no job yet.
  const job = kit.agents.job[i] ?? -1;
  return job < 0 || kit.jobs.byId(job) !== null;
}
