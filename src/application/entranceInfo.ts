import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { Brood } from '@domain/colony/Brood';
import type { SealPhase } from '@domain/entrance/EntranceSeal';
import { RescueDepth } from '@domain/entrance/RescueDepth';
import { autoOpenAt } from '@domain/entrance/SealSystem';
import type { Simulation } from '@domain/sim/Simulation';
import type { ChamberPurpose, Zone } from '@domain/world/Zone';

/** Where the young are carried, or would be (MS-07b). */
export interface RescueTarget {
  readonly purpose: ChamberPurpose;
  /** Deeper than the rain running in reaches. */
  readonly safe: boolean;
}

/** The young being carried down (MS-07b). */
export interface RescueInfo {
  /** Young not yet in the chamber they are carried to. */
  readonly left: number;
  /** Garden time it ends at by itself; null while it rains. */
  readonly endsAtMs: number | null;
  /** The colony began it by itself (the self-closing upgrade). */
  readonly byColony: boolean;
}

/** The nest entrance (MS-07, ADR-0073), the rescue and the self-closing upgrade (MS-07b). */
export interface EntranceInfo {
  readonly phase: SealPhase;
  /**
   * Garden time the phase ends at: the hole filled (null while the ants come in), dug open, or
   * opened by itself (null while it rains); null when open.
   */
  readonly endsAtMs: number | null;
  /** How far the hole is filled, 0 (open) … 1 (sealed). */
  readonly filled: number;
  /** Rain is running in at it now: it rains, and it is open. */
  readonly flooding: boolean;
  readonly worldMs: number;
  /** The rescue under way, or null (MS-07b). */
  readonly rescue: RescueInfo | null;
  /** Where the young go, or would go now; null without chambers. */
  readonly rescueTo: RescueTarget | null;
  /** The self-closing upgrade: not built, switched on, or off. */
  readonly auto: 'locked' | 'on' | 'off';
  /** The colony closed it by itself. */
  readonly byColony: boolean;
}

const PARTS = { hourMs: WEATHER_BALANCE.slotMs, times: ENTRANCE_BALANCE };
const DEPTH = new RescueDepth(NEST_SLICE.depthVoxels, ENTRANCE_BALANCE.inflow.reachVoxels);

/** Null without a colony. */
export function entranceInfo(sim: Simulation): EntranceInfo | null {
  const { temporary, weather, clock, colony } = sim;
  if (!temporary) return null;
  const { seal } = temporary;
  const now = clock.worldMs;
  const { phase, sinceMs, fillFromMs } = seal;
  const { fillMs, openMs } = ENTRANCE_BALANCE;
  let endsAtMs: number | null = null;
  let filled = phase === 'open' ? 0 : 1;
  if (phase === 'closing') {
    endsAtMs = fillFromMs === null ? null : fillFromMs + fillMs;
    filled = fillFromMs === null ? 0 : clamp01((now - fillFromMs) / fillMs);
  } else if (phase === 'opening') {
    endsAtMs = sinceMs + openMs;
    filled = clamp01(1 - (now - sinceMs) / openMs);
  } else if (phase === 'sealed' && !seal.byColony) {
    endsAtMs = autoOpenAt(sinceMs, weather, now, PARTS);
  }
  const flooding = weather?.kind === 'rain' && !seal.shut;
  const built = colony?.projects.done('autoSeal') ?? false;
  return {
    ...{ phase, endsAtMs, filled, flooding, worldMs: now },
    ...rescueOf(sim),
    auto: built ? (seal.autoOff ? 'off' : 'on') : 'locked',
    byColony: seal.byColony,
  };
}

/** The rescue under way, and where the young go. */
function rescueOf({ temporary, colony, zones, weather, clock }: Simulation) {
  const list = zones?.list ?? [];
  const rescue = temporary?.rescue ?? null;
  const to = rescue ? rescue.to : DEPTH.target(list);
  const zone = list[to];
  const rescueTo = zone ? { purpose: zone.purpose, safe: !DEPTH.shallow(zone) } : null;
  if (!rescue || !colony) return { rescue: null, rescueTo };
  return {
    rescue: {
      left: leftOutside(colony.brood, to),
      endsAtMs: autoOpenAt(rescue.sinceMs, weather, clock.worldMs, PARTS),
      byColony: rescue.byColony,
    },
    rescueTo,
  };
}

/** Young lying anywhere but chamber `to`. */
function leftOutside(brood: Brood, to: Zone['id']): number {
  let left = 0;
  for (let k = 0; k < brood.size; k++) if (brood.zoneAt(k) !== to) left += brood.countAt(k);
  return left;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
