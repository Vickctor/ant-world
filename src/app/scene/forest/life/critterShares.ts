import type { WeatherKind } from '@domain/climate/Weather';
import type { UndergrowthState } from '@view3d/scene/undergrowthYear';
import type { CritterKind } from './critterKinds';

/** What decides how many of the small animals are about. */
export interface CritterTimes {
  readonly undergrowth: UndergrowthState;
  /** How bright the sun shines, 0 … 1. */
  readonly sun: number;
  /** The day's brightness: 1 by day, 0.7 at sunset, 0.22 at night. */
  readonly brightness: number;
  readonly weather: WeatherKind | null;
  readonly dew: number;
  /** How wet the ground is, 0 … 1. */
  readonly wet: number;
  /** 0 … 365. */
  readonly yearDay: number;
}

/** How many of each kind are about, 0 … 1, written into `out`. */
export function critterShares(
  now: CritterTimes,
  out: Record<CritterKind, number>,
): Record<CritterKind, number> {
  const { undergrowth, sun, weather, dew, brightness, yearDay, wet } = now;
  const pours = weather === 'rain' || weather === 'snow';
  const dry = weather === 'drought' || weather === 'heat';
  const dry01 = pours ? 0 : 1;
  const { flower, fern } = undergrowth;
  // Butterflies and bees need the sun and flowers; a bumblebee flies in the cool and a drizzle.
  out.butterfly = flower * sun * dry01;
  out.bee = flower * sun * dry01;
  out.bumblebee = flower * rise(brightness, 0.55, 0.85) * (pours ? 0.25 : 1);
  out.ladybird = flower * (0.25 + 0.75 * sun) * (pours ? 0.3 : 1);
  const damp = weather === 'rain' || dew > 0.3 ? 1 : 0.45;
  const crawls = weather === 'snow' ? 0 : fern;
  out.snail = crawls * (dry ? 0.1 : damp);
  out.dragonfly = hump(yearDay, [140, 165, 255, 285]) * sun * dry01;
  // They dance at dawn and dusk, over the same place.
  out.midges =
    hump(yearDay, [100, 130, 275, 305]) * hump(brightness, [0.36, 0.5, 0.8, 0.93]) * dry01;
  const dark = 1 - rise(brightness, 0.3, 0.45);
  out.firefly = hump(yearDay, [148, 158, 205, 225]) * dark * dry01;
  out.earthworm = crawls * (weather === 'rain' ? 1 : rise(wet, 0.55, 0.8));
  out.woodlice = crawls * (dry ? 0.35 : 0.6 + 0.4 * Math.max(dark, damp));
  out.millipede = crawls * (dry ? 0.2 : damp);
  out.springtails = weather === 'snow' ? 0 : 0.3 + 0.7 * fern;
  out.bushCricket = hump(yearDay, [150, 175, 280, 305]) * rise(brightness, 0.4, 0.7) * dry01;
  return out;
}

function rise(x: number, from: number, to: number): number {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Up from the first to the second, down from the third to the fourth. */
function hump(x: number, [a, b, c, d]: readonly [number, number, number, number]): number {
  return rise(x, a, b) * (1 - rise(x, c, d));
}
