import type { WeatherKind } from '../climate/Weather';
import type { DepartureCause } from '../colony/Departed';
import type { ColonyRule } from '../colonyRules/ColonyRules';
import type { StampId } from '../progress/Stamp';
import type { ChamberPurpose } from '../world/Zone';

/** The colony as it stood when an absence began, and when it was caught up. */
export interface AbsenceLedger {
  readonly workers: number;
  readonly eggs: number;
  readonly larvae: number;
  readonly pupae: number;
  /** The stores, as the meters show them (0 … 100). */
  readonly sugar: number;
  readonly protein: number;
  readonly water: number;
  /** The aphids on the plants the colony knows. */
  readonly aphids: number;
  /** The waste in the nest (mg), and the bodies lying in it. */
  readonly nestWasteMg: number;
  readonly bodiesInNest: number;
  /** 0 … 1; null without a queen. */
  readonly queenCondition: number | null;
}

/** What became of the queen while the player was away. */
/** 'replaced': a new queen came out (M10-08). */
export type QueenFate = 'well' | 'weakened' | 'died' | 'replaced';

/**
 * What happened while the player was away (M2-06, ADR-0038), as codes and numbers: the view
 * writes the sentences. Made by the catch-up's journal when a long absence has been caught up.
 */
export type FiredRule = Pick<ColonyRule, 'when' | 'act'>;

export interface AbsenceRecord {
  /** The wall time the absence began and ended, and how much of it the colony rested. */
  readonly fromWall: number;
  readonly toWall: number;
  readonly restedMs: number;
  /** The garden's hours of each weather. */
  readonly weatherHours: Readonly<Record<WeatherKind, number>>;
  /**
   * Pieces of food the colony found (before MS-04: that turned up in the garden), and the ones
   * it took from.
   */
  readonly foodAppeared: number;
  readonly foodUsed: number;
  /** What the foragers and the tenders brought into the stores (mg); the honeydew is sugar. */
  readonly sugarMg: number;
  readonly proteinMg: number;
  readonly waterMg: number;
  readonly honeydewMg: number;
  /** Plants whose aphids the scouts came upon. */
  readonly aphidsFound: number;
  readonly hatched: number;
  /** The ants that died or left, by cause; the ones the player knew, by id. */
  readonly departed: Readonly<Record<DepartureCause, number>>;
  readonly familiar: readonly number[];
  readonly queen: QueenFate;
  /** The colony died out. */
  readonly ended: boolean;
  /** Waste and bodies the cleaners carried out. */
  readonly carriedOutMg: number;
  readonly bodiesCarried: number;
  /**
   * The places the colony dug out meanwhile, in order: a chamber's purpose, null for a plain
   * place (schema 41, M3-03); and the soil carried out to the mound (mm³).
   */
  readonly dug: readonly (ChamberPurpose | null)[];
  readonly soilMm3: number;
  /** The stamps the colony earned meanwhile, in order (schema 17, M2-07). */
  readonly stamps: readonly StampId[];
  readonly before: AbsenceLedger;
  readonly after: AbsenceLedger;
  /** The player's rules that came on meanwhile, each once, in order (schema 69, M10-11). */
  readonly rules: readonly FiredRule[];
  /** The player has closed its page. */
  readonly seen: boolean;
}
