import type { Prey } from '@domain/prey/Prey';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { PreyHerd } from '@domain/prey/PreyHerd';

/** What a living insect of the garden is doing (MS-08). */
export type PreyDoing =
  'walking' | 'resting' | 'fleeing' | 'curled' | 'climbing' | 'eating' | 'leaving';

export interface PreyInfo {
  readonly id: number;
  readonly kind: PreyKind;
  readonly doing: PreyDoing;
  /** Garden time until it is gone (ms). */
  readonly leftMs: number;
}

/** The insect `id` as its card shows it; null when it is not (or no longer) in the garden. */
export function preyInfo(
  herd: PreyHerd | null,
  id: number,
  { simMs, worldMs }: { readonly simMs: number; readonly worldMs: number },
  leaveAheadMs: number,
): PreyInfo | null {
  const prey = herd?.byId(id);
  if (!prey) return null;
  const leftMs = Math.max(0, prey.leavesAt - worldMs);
  return { id, kind: prey.kind, doing: doingOf(prey, simMs, leftMs <= leaveAheadMs), leftMs };
}

function doingOf(prey: Prey, simMs: number, leaving: boolean): PreyDoing {
  if (simMs < prey.startledUntil) return prey.kind === 'caterpillar' ? 'curled' : 'fleeing';
  if (prey.eating) return 'eating';
  if (leaving) return 'leaving';
  if (prey.errand === 'up') return 'climbing';
  return prey.walking ? 'walking' : 'resting';
}
