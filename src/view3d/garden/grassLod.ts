/**
 * Grass density and its distance thinning (docs/ASSETS.md, "Fű"). Pure functions, so the
 * rules are testable without a renderer.
 */

/** Tufts per square decimetre of lawn, per quality setting. */
export const GRASS_DENSITY_PER_DM2 = {
  off: 0,
  low: 50,
  medium: 120,
  high: 300,
} as const;

export type GrassLevel = keyof typeof GRASS_DENSITY_PER_DM2;

export const GRASS_LEVELS: readonly GrassLevel[] = ['off', 'low', 'medium', 'high'];

export function isGrassLevel(value: string | null): value is GrassLevel {
  return value !== null && (GRASS_LEVELS as readonly string[]).includes(value);
}

/** Within this camera distance every tuft is drawn. */
const FULL_DENSITY_DISTANCE_MM = 600;
/** Even far away, at least this share of the tufts stays. */
const MIN_KEEP = 0.35;
/** Tufts near the cut-off shrink over this share of the ranks instead of popping. */
const FADE_RANKS = 0.06;
/** Far tufts grow wider to cover the gaps their thinned-out neighbours leave. */
const MAX_WIDTH_BOOST = 1.6;

/**
 * Share of the tufts kept at this camera distance: a tuft covers less of the screen the
 * farther it is, so fewer of them give the same look.
 */
export function grassKeep(distanceMm: number): number {
  if (!(distanceMm > FULL_DENSITY_DISTANCE_MM)) {
    return 1;
  }
  return Math.max(MIN_KEEP, FULL_DENSITY_DISTANCE_MM / distanceMm);
}

/**
 * Height factor of a tuft of `rank` (uniform in [0, 1), fixed per tuft) when `keep` of them
 * stay: 1 well below the cut-off, shrinking to 0 just under it, 0 above it.
 */
export function grassFade(rank: number, keep: number): number {
  return Math.max(0, Math.min(1, (keep - rank) / FADE_RANKS));
}

/** Width factor of the kept tufts at this keep share. */
export function grassWidthBoost(keep: number): number {
  return Math.min(MAX_WIDTH_BOOST, 1 / Math.sqrt(Math.max(keep, 1e-6)));
}
