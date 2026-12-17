import type { Simulation } from '@domain/sim/Simulation';
import type { DayInfo, TimeInfo } from '../SimulationPort';
import { type SeasonInfo, seasonInfo } from '../seasonInfo';

/** The clocks and their tempo, as the port answers them. */
export function timeInfo({ clock, time }: Pick<Simulation, 'clock' | 'time'>): TimeInfo {
  return {
    tick: clock.tick,
    simMs: clock.simMs,
    bioMs: clock.bioMs,
    wallMs: clock.wallMs,
    worldMs: clock.worldMs,
    phase: time.phase,
    bioScale: time.bioScale,
    bioScaleOverride: time.bioScaleOverride,
    worldScale: time.worldScale,
    worldScaleOverride: time.worldScaleOverride,
    offline: time.offline,
  };
}

/** The time of day (M1-12); null without one. */
export function dayInfo(day: Simulation['day']): DayInfo | null {
  if (!day) return null;
  return {
    minuteOfDay: day.minuteOfDay,
    phase: day.phase,
    sunElevationDeg: day.sunElevationDeg,
    sunAzimuthDeg: day.sunAzimuthDeg,
    nightness: day.nightness,
    sunriseMin: day.sunriseMin,
    sunsetMin: day.sunsetMin,
    dew: day.dew,
    follow: day.follow,
    overrideMin: day.overrideMin,
    outsideShare: day.outsideShare,
    middayRest: day.middayRest,
  };
}

/** The clocks' answers: the tempo, the time of day (M1-12) and the year (M4-01). */
export function clockAnswer(
  type: 'Time' | 'Day' | 'Season',
  sim: Pick<Simulation, 'clock' | 'time' | 'day' | 'season' | 'weather' | 'colony' | 'zones'>,
): TimeInfo | DayInfo | SeasonInfo | null {
  if (type === 'Time') return timeInfo(sim);
  return type === 'Day' ? dayInfo(sim.day) : seasonInfo(sim);
}
