import type { Rgb } from './daylight';

/**
 * How a season looks (M4-01b, ADR-0079): the greens of the plants turn towards `green` by
 * `greenShare`, and the light is graded by `grade` (a mild colour filter: spring fresh green,
 * summer warm gold, autumn rust, winter blue-grey); `golden` is how strong the golden hour is.
 */
export interface SeasonKey {
  readonly green: Rgb;
  readonly greenShare: number;
  readonly grade: Rgb;
  readonly golden: number;
}

/** The look at the middle of each season (day of the year), blended day by day in between. */
const KEYS: readonly (SeasonKey & { readonly day: number })[] = [
  {
    day: 15,
    green: [0.46, 0.48, 0.36],
    greenShare: 0.6,
    grade: [0.94, 0.97, 1.05],
    golden: 0.55,
  },
  {
    day: 104,
    green: [0.42, 0.74, 0.2],
    greenShare: 0.3,
    grade: [0.98, 1.03, 0.97],
    golden: 0.85,
  },
  { day: 196, green: [0.48, 0.62, 0.2], greenShare: 0, grade: [1.03, 1, 0.94], golden: 1 },
  {
    day: 288,
    green: [0.78, 0.52, 0.16],
    greenShare: 0.55,
    grade: [1.05, 0.98, 0.9],
    golden: 0.85,
  },
];

const YEAR = 365;

/** The look on `yearDay` (0 … 365, with its fraction), filled into `out`. */
export function seasonKeyAt(yearDay: number, out: MutableSeasonKey): MutableSeasonKey {
  const day = ((yearDay % YEAR) + YEAR) % YEAR;
  // The last key on or before the day; before the first one, last year's last.
  let k = KEYS.length - 1;
  while (k >= 0 && (KEYS[k]?.day ?? 0) > day) k--;
  if (k < 0) k = KEYS.length - 1;
  const low = KEYS[k] ?? KEYS[0];
  const high = KEYS[(k + 1) % KEYS.length] ?? KEYS[0];
  if (!low || !high) return out;
  const span = (high.day - low.day + YEAR) % YEAR || YEAR;
  const t = smooth(((day - low.day + YEAR) % YEAR) / span);
  mixInto(out.green, low.green, high.green, t);
  mixInto(out.grade, low.grade, high.grade, t);
  out.greenShare = low.greenShare + (high.greenShare - low.greenShare) * t;
  out.golden = low.golden + (high.golden - low.golden) * t;
  return out;
}

/** A season's look to be filled in place. */
export interface MutableSeasonKey {
  readonly green: [number, number, number];
  greenShare: number;
  readonly grade: [number, number, number];
  golden: number;
}

/** Midsummer's look: what the garden looked like before the seasons. */
export function summerKey(): MutableSeasonKey {
  return { green: [0.48, 0.62, 0.2], greenShare: 0, grade: [1, 1, 1], golden: 1 };
}

/**
 * Frost (0 … 1) on a cold dawn: the dew freezes where the air is near or below freezing, and in
 * a hard frost a faint rime stays all day.
 */
export function frostOf(dew: number, airC: number): number {
  const cold = clamp01((FROST_FROM_C - airC) / (FROST_FROM_C - FROST_FULL_C));
  const rime = RIME * clamp01((RIME_FROM_C - airC) / (RIME_FROM_C - RIME_FULL_C));
  return Math.max(clamp01(dew) * cold, rime);
}

/** How white the ground lies under `snowMm` of snow (0 … 1): a thin layer still shows through. */
export function snowCoverOf(snowMm: number): number {
  return smooth(clamp01(snowMm / FULL_COVER_MM));
}

const FROST_FROM_C = 3;
const FROST_FULL_C = -1;
const RIME = 0.35;
const RIME_FROM_C = -1;
const RIME_FULL_C = -6;
const FULL_COVER_MM = 12;

function mixInto(out: [number, number, number], a: Rgb, b: Rgb, t: number): void {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}
