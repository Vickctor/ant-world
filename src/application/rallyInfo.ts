import type { RallyCall } from '@domain/rally/RallyCall';
import type { FoodKind } from '@domain/world/FoodItem';
import type { SurfaceFood } from '@domain/world/SurfaceFood';

/** The rally that runs (MS-05): where, for what, with how many ants and for how long yet. */
export interface RunningRally {
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** The food it was called to; null for a place. */
  readonly food: FoodKind | null;
  readonly ants: number;
  /** Bites and crops its ants have taken. */
  readonly loads: number;
  /** Garden time left (ms). */
  readonly leftMs: number;
}

export interface RallyInfo {
  /** The ants assigned to no work: those that can be called, the ones out on a rally too. */
  readonly free: number;
  /** The weather or the midday rest keeps the ants in: none can be called. */
  readonly sheltering: boolean;
  readonly running: RunningRally | null;
}

export function rallyInfo(
  rally: RallyCall,
  free: number,
  food: SurfaceFood | null,
  worldMs: number,
): RallyInfo {
  const call = rally.call;
  const item = call?.item ?? null;
  return {
    free,
    sheltering: rally.sheltering,
    running: call && {
      x: call.x,
      z: call.z,
      radiusMm: call.radiusMm,
      food: item === null ? null : (food?.byId(item)?.kind ?? null),
      ants: rally.size,
      loads: rally.loads,
      leftMs: Math.max(0, call.untilMs - worldMs),
    },
  };
}
