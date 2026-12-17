import { ENTRANCE_BALANCE } from '@content/balance/entrance';
import { WEATHER_BALANCE } from '@content/balance/weather';
import type { SealPhase } from '@domain/entrance/EntranceSeal';
import { autoOpenAt } from '@domain/entrance/SealSystem';
import type { Simulation } from '@domain/sim/Simulation';

/** The nest entrance (MS-07, ADR-0073). */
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
}

const PARTS = { hourMs: WEATHER_BALANCE.slotMs, times: ENTRANCE_BALANCE };

/** Null without a colony. */
export function entranceInfo({ temporary, weather, clock }: Simulation): EntranceInfo | null {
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
  } else if (phase === 'sealed') {
    endsAtMs = autoOpenAt(sinceMs, weather, now, PARTS);
  }
  const flooding = weather?.kind === 'rain' && !seal.shut;
  return { phase, endsAtMs, filled, flooding, worldMs: now };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
