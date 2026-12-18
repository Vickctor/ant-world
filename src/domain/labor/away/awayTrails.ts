import type { Trail } from '../../trail/Trail';
import type { AwayStep, Spot } from './AwayStep';

/**
 * The drawn trails while the player is away (MS-06, ADR-0070): the ants laying one walk on at
 * `mmPerS`, and at its end it is laid by all of them.
 */
export function layTrails({ trails, dtMs, pace, events }: AwayStep, mmPerS: number): void {
  for (const trail of trails?.list ?? []) {
    if (!trails || trail.layers.length === 0) continue;
    if (!trail.laid) trail.layTo(trail.laidMm + (mmPerS * pace * dtMs) / 1_000);
    if (trail.laidMm < trail.lengthMm) continue;
    for (const ant of [...trail.layers]) {
      if (trails.finish(ant)) events.emit({ type: 'TrailLaid', slot: trail.slot });
    }
  }
}

/**
 * The straight distance that takes as long to walk as the way to `spot` along `trail` (mm): its
 * length, walked faster, and the rest from its end; `detour`: what the trips add to a straight
 * distance.
 */
export function reachAlong(trail: Trail, spot: Spot, detour: number, knowledge: number): number {
  const rest = Math.hypot(trail.endX - spot.x, trail.endZ - spot.z);
  return trail.lengthMm / (trail.boost(knowledge) * detour) + rest;
}
