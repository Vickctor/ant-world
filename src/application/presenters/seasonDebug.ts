import type { Season, SeasonPart } from '@domain/time/Season';
import type { CalendarMode } from '@domain/time/SeasonClock';
import type { SimulationPort } from '../SimulationPort';

/** The game's year on the debug panel (M4-01). */
export interface SeasonDebugModel {
  readonly mode: CalendarMode;
  readonly season: Season;
  readonly part: SeasonPart;
  readonly month: number;
  readonly dayOfMonth: number;
  /** The air by the ground, to 0.1 °C. */
  readonly airC: number;
  /** The date is shifted by the debug panel. */
  readonly shifted: boolean;
}

/** The year now, or null without one. */
export function seasonDebug(port: SimulationPort): SeasonDebugModel | null {
  const info = port.query({ type: 'Season' });
  if (!info) return null;
  return {
    ...{ mode: info.mode, season: info.season, part: info.part },
    ...{ month: info.month, dayOfMonth: info.dayOfMonth },
    airC: Math.round(info.airC * 10) / 10,
    shifted: info.shiftDays !== 0,
  };
}
