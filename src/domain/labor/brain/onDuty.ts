import type { Squad } from '../../squad/Squad';
import type { BrainContext } from './BrainContext';

/**
 * The squad ant `antId` is out with now (MS-05b, ADR-0064); null when it is in none, or its
 * squad rests in the nest: in rain and the midday rest always, at night unless it was sent
 * out in that night. Allocates nothing.
 */
export function onDuty(
  antId: number,
  ctx: Pick<BrainContext, 'squads' | 'sheltering' | 'resting'>,
): Squad | null {
  if (ctx.sheltering) return null;
  const squad = ctx.squads?.of(antId) ?? null;
  return squad && ctx.resting && !squad.order.awake ? null : squad;
}
