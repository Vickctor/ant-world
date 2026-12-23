import type { DifficultyId } from '../difficulty/DifficultyPolicy';
import type { Season } from '../time/Season';

/** The great events' numbers (content/balance/story.ts). */
export interface StoryBalance {
  /** Garden days from one event to the next: at least, and at most. */
  readonly gapDays: readonly [number, number];
  /** The minutes of the garden's day its omen comes between. */
  readonly omenMin: readonly [number, number];
  readonly cloudburst: CloudburstBalance;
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
