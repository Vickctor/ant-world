/**
 * The chronicle's lines (M2-07c, ADR-0040, ADR-0043): what happened, as a code and its
 * parameters; the sentences are UI text (src/ui/i18n). In priority order: when a garden day is
 * full, a line of a later kind gives way to one of an earlier kind. The favourites and the
 * queen's lines joined with M2-07d (ADR-0044), the great feast (`bounty`) and the heavy losses in
 * a hunt and among the aphids with M5-03b (ADR-0129).
 */
export const CHRONICLE_KINDS = [
  'favourite',
  'leaderLost',
  'farewell',
  'famineBegan',
  'famineEnded',
  'queenWeakened',
  'queenRecovered',
  'queenRaised',
  'flight',
  'alatesGrown',
  'alatesGone',
  'queenAgeing',
  'cloudburst',
  'huntLoss',
  'stamp',
  'bounty',
  'feast',
  'spider',
  'bird',
  'web',
  'antlion',
  'toad',
  'lizard',
  'wildFound',
  'wildOpened',
  'wildLoss',
  'hunt',
  'peak',
  'winterBegan',
  'winterEnded',
  'rain',
  'drought',
  'heat',
  'snow',
  'aphids',
  'aphidsEaten',
  'ladybirdDriven',
  'aphidsGone',
] as const;
export type ChronicleKind = (typeof CHRONICLE_KINDS)[number];

/** The chronicle's filters. */
export const CHRONICLE_CATEGORIES = [
  'brood',
  'colony',
  'garden',
  'food',
  'loss',
  'season',
  'queen',
] as const;
export type ChronicleCategory = (typeof CHRONICLE_CATEGORIES)[number];

/** The lacks whose start and end the chronicle tells. */
export const FAMINE_LACKS = ['hunger', 'thirst'] as const;

/** One line of the chronicle. */
export interface ChronicleEntry {
  readonly kind: ChronicleKind;
  readonly category: ChronicleCategory;
  /** The garden's time it happened (to the minute), and its garden day (local midnight). */
  readonly worldMs: number;
  readonly day: number;
  /** The ant it is about, and its name then; null if none. */
  readonly antId: number | null;
  readonly name: string | null;
  /** A code: the stamp, the lack, the food, how the ant left; null if none. */
  readonly param: string | null;
  /** A number: the workers of a new peak; null if none. */
  readonly count: number | null;
}

export function isChronicleKind(value: unknown): value is ChronicleKind {
  return typeof value === 'string' && (CHRONICLE_KINDS as readonly string[]).includes(value);
}

export function isChronicleCategory(value: unknown): value is ChronicleCategory {
  return typeof value === 'string' && (CHRONICLE_CATEGORIES as readonly string[]).includes(value);
}

/** Smaller is more important. */
export function chroniclePriority(kind: ChronicleKind): number {
  return CHRONICLE_KINDS.indexOf(kind);
}
