import type { WorkKind } from '../labor/WorkKind';

export const NOTE_OCCASIONS = ['rain', 'protein', 'waste'] as const;
/**
 * The occasions a decision note answers (M2-06b, ADR-0039): rain is coming, the larvae want
 * more protein than the stores hold, the nest is dirty. Food is never one: the player learns
 * of it through the scouts, as the colony does.
 */
export type NoteOccasion = (typeof NOTE_OCCASIONS)[number];

export const NOTE_OPTIONS = [
  'gatherBeforeRain',
  'homeBeforeRain',
  'tendBeforeRain',
  'seekProtein',
  'aphidsWait',
  'cleanMore',
] as const;
/** What the player may choose in a note; doing nothing is no option, it changes nothing. */
export type NoteOption = (typeof NOTE_OPTIONS)[number];

export function isNoteOption(value: unknown): value is NoteOption {
  return typeof value === 'string' && (NOTE_OPTIONS as readonly string[]).includes(value);
}

/** The occasion each option answers; it lasts until that occasion is over. */
export const OCCASION_OF_OPTION: Readonly<Record<NoteOption, NoteOccasion>> = {
  gatherBeforeRain: 'rain',
  homeBeforeRain: 'rain',
  tendBeforeRain: 'rain',
  seekProtein: 'protein',
  aphidsWait: 'protein',
  cleanMore: 'waste',
};

/** The options a note on `occasion` offers, in their order. */
export function optionsFor(occasion: NoteOccasion): NoteOption[] {
  return NOTE_OPTIONS.filter((option) => OCCASION_OF_OPTION[option] === occasion);
}

/** One work's share moved wholly into another while the shift lasts. */
export interface SharePause {
  readonly kind: WorkKind;
  readonly into: WorkKind;
}

/** What a chosen option does to the player's directives while it lasts (content/balance/notes.ts). */
export interface ShiftEffect {
  /** This work's share is raised to at least `atLeastPercent`; the others shrink in proportion. */
  readonly raise: WorkKind | null;
  /** This work is not done; its share goes to another. */
  readonly pause: SharePause | null;
  /** The resting reserve goes out too: as many work outside as ever may (`outside.maxShare`). */
  readonly rally: boolean;
  /** Nobody goes out. */
  readonly stayIn: boolean;
}

/** How a shift moves the directives (content/balance/notes.ts `shift`). */
export interface ShiftRules {
  readonly atLeastPercent: number;
  /** A shift ends at the latest this long after it began (garden time, ms). */
  readonly maxMs: number;
  readonly effects: Readonly<Record<NoteOption, ShiftEffect>>;
}
