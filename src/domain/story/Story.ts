import type { Hashable, StateHasher } from '../core/StateHasher';
import { hashFeast, type SavedFeast } from './Feast';

export const STORY_TURNS = ['cloudburst', 'quiet', 'feast'] as const;
/** What the storyteller's day brought (M5-03a, the feast M5-03b); `quiet`: nothing. */
export type StoryTurn = (typeof STORY_TURNS)[number];

/** The storyteller's memory as plain data (schema 57). */
export interface SavedStory {
  /** The garden day (local days since 1970) of the next great event; null before the first. */
  readonly nextDay: number | null;
  readonly last: StoryTurn;
  /** The feast lying in the forest (M5-03b, schema 58); null for none. */
  readonly feast: SavedFeast | null;
}

export const NO_STORY: SavedStory = { nextDay: null, last: 'quiet', feast: null };

/** What the forest's storyteller remembers: when its next event comes, and the last one. */
export class Story implements Hashable {
  nextDay: number | null;
  last: StoryTurn;
  feast: SavedFeast | null;

  constructor(saved: SavedStory = NO_STORY) {
    this.nextDay = saved.nextDay;
    this.last = saved.last;
    this.feast = saved.feast;
  }

  data(): SavedStory {
    return { nextDay: this.nextDay, last: this.last, feast: this.feast };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.nextDay ?? -1).string(this.last);
    if (this.feast) hashFeast(hasher, this.feast);
  }
}
