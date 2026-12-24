import type { DifficultyId } from '../difficulty/DifficultyPolicy';
import type { Season } from '../time/Season';
import type { FoodKind } from '../world/FoodItem';
import type { SpellBalance } from './WinterSpell';

/** The great events' numbers (content/balance/story.ts). */
export interface StoryBalance {
  /** Garden days from one event to the next: at least, and at most. */
  readonly gapDays: readonly [number, number];
  /** The minutes of the garden's day its omen comes between. */
  readonly omenMin: readonly [number, number];
  readonly cloudburst: CloudburstBalance;
  readonly feast: FeastBalance;
  /** The winter's events (M10-03). */
  readonly winter: SpellBalance;
}

/** A feast's food, and its size against the kind's usual one: what it holds goes with the cube. */
export interface FeastFood {
  readonly kind: FoodKind;
  readonly scale: number;
}

export interface FeastBalance {
  /** What falls in each season; none: no feast then. */
  readonly foods: Readonly<Record<Season, readonly FeastFood[]>>;
  /** How far from the entrance it falls (mm). */
  readonly ringMm: readonly [number, number];
  /** Garden minutes until the spider comes for the ants there: at least, and at most. */
  readonly spiderMin: readonly [number, number];
  /** How far beyond the feast the spider turns up (mm). */
  readonly spiderFromMm: number;
}

export interface CloudburstBalance {
  /** The chance that an event is a cloudburst, by season; and how the mode scales it. */
  readonly chance: Readonly<Record<Season, number>>;
  readonly modeScale: Readonly<Record<DifficultyId, number>>;
  /** Whole garden hours between the omen's hour and the first of the rain. */
  readonly aheadHours: number;
  readonly hours: number;
  /** A colony with fewer workers has none. */
  readonly minWorkers: number;
  /** Below this many workers, or in want, a colony is weak: no second trouble at a time. */
  readonly weakWorkers: number;
  /** The share of the workers drowned if the entrance stays open throughout. */
  readonly drownShare: number;
  /** The share of the stores lost then, if every store chamber lies where the water reaches. */
  readonly storeShare: number;
  /** What a storm nobody saw coming costs, against that. */
  readonly mildScale: number;
  /** What the stores lose where nobody dies, against that. */
  readonly gentleScale: number;
}
