import { type Daylight, lightDirection, type Rgb } from './daylight';

/** What the film's light needs to know of the day beside its plain light. */
export interface FilmHour {
  readonly elevationDeg: number;
  readonly azimuthDeg: number;
  /** 0 by day, 1 in the moonlight. */
  readonly night: number;
  /** The weather's share of the clear sun. */
  readonly sun: number;
}

/** The film's sun never stands higher (degrees), and shines this much more from the side. */
const TOP_ELEVATION_DEG = 34;
const TURN_DEG = 38;

/**
 * The film look's light: under an open sky a lower, warmer and stronger sun against a bluer
 * sky, for longer shadows and more shape; a low sun gains less, or it would burn the grass out.
 * Under clouds and at night the fill stays as it was. The lit soil shines back into the shadows.
 */
export function filmDaylight(day: Daylight, hour: FilmHour): Daylight {
  const high = clamp01((hour.elevationDeg - 2) / 20);
  const open = clamp01((hour.sun - 0.3) / 0.7) * (1 - hour.night);
  return {
    ...day,
    sun: day.sun * (1.15 + 0.45 * open * high),
    sunColor: tint(day.sunColor, warmed([1, 0.87, 0.68], open)),
    sky: day.sky * (1.3 - 0.35 * open * high),
    skyColor: tint(day.skyColor, warmed([0.99, 1, 1.02], open)),
    groundColor: tint(day.groundColor, [1.9, 1.7, 1.45]),
    softness: day.softness * (1 - 0.4 * open),
    haze: tint(day.haze, warmed([1.25, 1.12, 0.85], open)),
    direction: lightDirection(
      Math.min(TOP_ELEVATION_DEG, hour.elevationDeg),
      hour.azimuthDeg - TURN_DEG,
      hour.night,
    ),
  };
}

/** `share` of the way from white to `colour`. */
function warmed(colour: Rgb, share: number): Rgb {
  const at = (k: 0 | 1 | 2) => 1 + (colour[k] - 1) * share;
  return [at(0), at(1), at(2)];
}

function tint(a: Rgb, b: Rgb): Rgb {
  return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}
