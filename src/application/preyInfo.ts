import type { Prey } from '@domain/prey/Prey';
import type { PreyKind } from '@domain/prey/PreyBalance';
import type { PreyHerd } from '@domain/prey/PreyHerd';

/** What a living insect of the garden is doing (MS-08). */
export type PreyDoing =
  | 'walking'
  | 'resting'
  | 'fleeing'
  | 'curled'
  | 'climbing'
  | 'eating'
  | 'leaving'
  | 'struggling'
  | SpiderDoing;
/** The wolf spider's own (MS-11): darting at an ant, waiting for one, eating it. */
type SpiderDoing = 'hunting' | 'lurking' | 'feeding';

export interface PreyInfo {
  readonly id: number;
  readonly kind: PreyKind;
  readonly doing: PreyDoing;
  /** Where a squad would hunt it (mm, MS-09). */
  readonly x: number;
  readonly z: number;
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
  const at = new Float32Array(3);
  herd?.spot(prey, at);
  const doing = doingOf(prey, simMs, leftMs <= leaveAheadMs);
  return { id, kind: prey.kind, doing, x: at[0] ?? 0, z: at[1] ?? 0, leftMs };
}

function doingOf(prey: Prey, simMs: number, leaving: boolean): PreyDoing {
  if (prey.held) return 'struggling';
  if (prey.bolting) return 'fleeing';
  if (prey.rushing) return 'hunting';
  if (simMs < prey.startledUntil) return prey.kind === 'caterpillar' ? 'curled' : 'fleeing';
  const spider = prey.kind === 'spider';
  if (prey.eating) return spider ? 'feeding' : 'eating';
  if (leaving) return 'leaving';
  if (prey.errand === 'up') return 'climbing';
  if (prey.walking) return 'walking';
  return spider ? 'lurking' : 'resting';
}
