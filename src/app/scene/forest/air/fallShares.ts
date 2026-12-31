import type { WeatherKind } from '@domain/climate/Weather';
import type { LeafState } from '@view3d/scene/leafYear';
import type { FallKind } from './falls';

export interface FallTimes {
  readonly weather: WeatherKind | null;
  readonly dew: number;
  /** How wet the ground is, 0 … 1. */
  readonly wet: number;
  readonly yearDay: number;
  readonly leaves: LeafState;
}

/** The dandelions let their seeds go from late spring to the end of summer (days of the year). */
const FLUFF = { from: 118, to: 245 } as const;
/** The oaks let their acorns fall in the autumn. */
const ACORN = { from: 250, to: 318 } as const;
/** New leaves hold on until then. */
const FRESH_UNTIL = 130;
/** After a rain it drips from the leaves while the ground is this wet; a heavy dew drips too. */
const DRIPS = { wet: 0.62, dew: 0.3 } as const;

/** How many of each kind come by, 0 … 1, written into `out`. */
export function fallShares(
  now: FallTimes,
  out: Record<FallKind, number>,
): Record<FallKind, number> {
  const { weather, dew, wet, yearDay, leaves } = now;
  const pours = weather === 'rain' || weather === 'snow';
  // The most while half of them are down; one now and then in the summer.
  const autumn = 4 * leaves.fallen * (1 - leaves.fallen);
  const holds = leaves.fallen > 0.97 || yearDay < FRESH_UNTIL;
  out.leaf = holds ? 0 : Math.min(1, 0.12 + autumn + 0.4 * leaves.turned);
  out.acorn = yearDay > ACORN.from && yearDay < ACORN.to ? 1 : 0;
  const flies = !pours && yearDay > FLUFF.from && yearDay < FLUFF.to;
  out.fluff = flies ? (weather === 'overcast' ? 0.5 : 1) : 0;
  const drips = weather === 'rain' || wet > DRIPS.wet || dew > DRIPS.dew;
  out.drop = drips && weather !== 'snow' ? 1 : 0;
  return out;
}

/** Squares of the ground looked at for its wetness: these many tell enough. */
const SAMPLES = 200;

/** How wet the ground is all over, 0 … 1. */
export function wetness(surface: Float32Array | undefined): number {
  if (!surface || surface.length === 0) return 0;
  const step = Math.max(1, Math.floor(surface.length / SAMPLES));
  let sum = 0;
  let seen = 0;
  for (let k = 0; k < surface.length; k += step) {
    sum += surface[k] ?? 0;
    seen++;
  }
  return sum / seen;
}
