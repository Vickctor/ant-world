import type { Hashable, StateHasher } from '../core/StateHasher';

export const STORY_TURNS = ['cloudburst', 'quiet'] as const;
/** What the storyteller's day brought (M5-03a); `quiet`: nothing bad. The feast is M5-03b. */
export type StoryTurn = (typeof STORY_TURNS)[number];

/** The storyteller's memory as plain data (schema 57). */
export interface SavedStory {
  /** The garden day (local days since 1970) of the next great event; null before the first. */
  readonly nextDay: number | null;
  readonly last: StoryTurn;
}

export const NO_STORY: SavedStory = { nextDay: null, last: 'quiet' };

/** What the forest's storyteller remembers: when its next event comes, and the last one. */
export class Story implements Hashable {
  nextDay: number | null;
  last: StoryTurn;

  constructor(saved: SavedStory = NO_STORY) {
    this.nextDay = saved.nextDay;
    this.last = saved.last;
  }

  data(): SavedStory {
    return { nextDay: this.nextDay, last: this.last };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.nextDay ?? -1).string(this.last);
  }
}
