import type { SavedStory } from './Story';

export const SPELL_KINDS = ['thaw', 'frost', 'melt'] as const;
/** A winter's event (M10-03): a warm day, a cold snap, or meltwater seeping in. */
export type SpellKind = (typeof SPELL_KINDS)[number];

/** A winter's event as plain data (schema 63). */
export interface WinterSpell {
  readonly kind: SpellKind;
  /** The garden's time it holds from and until (ms). */
  readonly fromMs: number;
  readonly untilMs: number;
}

/** What the spells do (content/balance/story.ts). */
export interface SpellBalance {
  /** How long one holds (garden hours). */
  readonly hours: number;
  /** The colony burns this much more while it holds: behind an open entrance, or a sealed one. */
  readonly appetite: Readonly<
    Record<SpellKind, { readonly open: number; readonly sealed: number }>
  >;
}

/** Whether `story`'s spell of `kind` holds at `atMs`. */
export function spellHolds(
  story: Pick<SavedStory, 'winter'> | null | undefined,
  kind: SpellKind,
  atMs: number,
): boolean {
  const spell = story?.winter;
  return !!spell && spell.kind === kind && atMs >= spell.fromMs && atMs < spell.untilMs;
}

/** How much more the colony burns at `atMs` for the spell that holds; 1 without one. */
export function spellAppetite(
  story: Pick<SavedStory, 'winter'> | null | undefined,
  atMs: number,
  sealed: boolean,
  balance: SpellBalance,
): number {
  const spell = story?.winter;
  if (!spell || !spellHolds(story, spell.kind, atMs)) return 1;
  const appetite = balance.appetite[spell.kind];
  return sealed ? appetite.sealed : appetite.open;
}
