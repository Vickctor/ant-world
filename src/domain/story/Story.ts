import type { Hashable, StateHasher } from '../core/StateHasher';
import { hashFeast, type SavedFeast } from './Feast';
import type { WinterSpell } from './WinterSpell';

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
  /** The latest winter's event (M10-03, schema 63); null before the first. */
  readonly winter: WinterSpell | null;
}

export const NO_STORY: SavedStory = { nextDay: null, last: 'quiet', feast: null, winter: null };

/** What the forest's storyteller remembers: when its next event comes, and the last one. */
export class Story implements Hashable {
  nextDay: number | null;
  last: StoryTurn;
  feast: SavedFeast | null;
  winter: WinterSpell | null;

  constructor(saved: SavedStory = NO_STORY) {
    this.nextDay = saved.nextDay;
    this.last = saved.last;
    this.feast = saved.feast;
    this.winter = saved.winter;
  }

  data(): SavedStory {
    const { nextDay, last, feast, winter } = this;
    return { nextDay, last, feast, winter };
  }

  hashInto(hasher: StateHasher): void {
    hasher.float64(this.nextDay ?? -1).string(this.last);
    if (this.feast) hashFeast(hasher, this.feast);
    const spell = this.winter;
    if (spell) hasher.string(spell.kind).float64(spell.fromMs).float64(spell.untilMs);
  }
}
