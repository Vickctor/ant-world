/** The small feedback lights (M5-02, ADR-0085): what each looks like, and how it lives. */
export const SPARK_KINDS = [
  'drop',
  'glint',
  'flash',
  'dust',
  'trail',
  'touch',
  'grit',
  'splash',
  'ooze',
] as const;
export type SparkKind = (typeof SPARK_KINDS)[number];

export interface SparkLook {
  /** sRGB colour. */
  readonly color: number;
  /** Peak opacity: the owner chose subtle ones. */
  readonly opacity: number;
  /** Radius (mm) at its start and at its end. */
  readonly fromMm: number;
  readonly toMm: number;
  /** How long it lasts (s). */
  readonly lifeS: number;
  /** How far it rises over its life (mm), besides its own drift. */
  readonly riseMm: number;
}

/**
 * Subtle on purpose (the owner's choice): small, short and faint.
 * - drop: a honeydew drop over an ant milking aphids, rising a little;
 * - glint: food a scout has just found;
 * - flash: a soft light where a worker hatched;
 * - dust: one mote of the cloud over a finished chamber;
 * - trail: one glow of the light that runs along a new pheromone trail;
 * - touch, grit, splash, ooze: what the player's ant feels and bites (M9-08), her own size.
 */
export const SPARK_LOOKS: Readonly<Record<SparkKind, SparkLook>> = {
  drop: { color: 0xf5b942, opacity: 0.9, fromMm: 0.35, toMm: 0.25, lifeS: 1.1, riseMm: 1.4 },
  glint: { color: 0xfff1b8, opacity: 0.75, fromMm: 0.3, toMm: 2.2, lifeS: 0.8, riseMm: 0.5 },
  flash: { color: 0xfff7e2, opacity: 0.45, fromMm: 0.5, toMm: 3.5, lifeS: 0.7, riseMm: 0 },
  dust: { color: 0xd2b48c, opacity: 0.5, fromMm: 1.2, toMm: 2.6, lifeS: 1.8, riseMm: 3 },
  trail: { color: 0x7fe6d6, opacity: 0.6, fromMm: 0.9, toMm: 0.4, lifeS: 0.7, riseMm: 0.3 },
  touch: { color: 0xfff1b8, opacity: 0.4, fromMm: 0.05, toMm: 0.16, lifeS: 0.28, riseMm: 0 },
  grit: { color: 0xb89a72, opacity: 0.9, fromMm: 0.06, toMm: 0.02, lifeS: 0.4, riseMm: 0.3 },
  splash: { color: 0xd8f1ff, opacity: 0.8, fromMm: 0.07, toMm: 0.02, lifeS: 0.4, riseMm: 0.5 },
  ooze: { color: 0xe8a21c, opacity: 0.95, fromMm: 0.05, toMm: 0.14, lifeS: 1.4, riseMm: 0.1 },
};

/** A spark's look at `t` (0 … 1 of its life): radius, opacity and how far it has risen. */
export interface SparkState {
  radiusMm: number;
  opacity: number;
  riseMm: number;
}

/**
 * Fades in over the first sixth, out after; grows (or shrinks) evenly; rises eased. Writes
 * into `out`, so the frame path allocates nothing.
 */
export function sparkAt(look: SparkLook, t: number, out: SparkState): SparkState {
  const clamped = Math.min(1, Math.max(0, t));
  const fade = clamped < 1 / 6 ? clamped * 6 : 1 - (clamped - 1 / 6) / (5 / 6);
  out.radiusMm = look.fromMm + (look.toMm - look.fromMm) * clamped;
  out.opacity = look.opacity * Math.max(0, fade);
  out.riseMm = look.riseMm * (1 - (1 - clamped) ** 2);
  return out;
}
