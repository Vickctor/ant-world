import { YEAR_GOALS } from '@content/balance/yearGoals';
import type { Colony } from '@domain/colony/Colony';
import type { DifficultyId } from '@domain/difficulty/DifficultyPolicy';
import type { Season } from '@domain/time/Season';
import type { SeasonRecord, YearBook, YearGoalId } from '@domain/year/YearBook';
import { seasonGoals } from '@domain/year/YearSystem';

/** A goal of the season under way (M10-10). */
export interface SeasonGoalInfo {
  readonly id: YearGoalId;
  readonly met: boolean;
  /** How far a goal of numbers is; null for one that is met or not. */
  readonly progress: { readonly count: number; readonly goal: number } | null;
}

export interface YearInfo {
  readonly year: number;
  readonly season: Season;
  readonly goals: readonly SeasonGoalInfo[];
  /** The seasons over, newest first. */
  readonly records: readonly SeasonRecord[];
  readonly unseen: number;
}

export function yearInfo(
  book: YearBook | null,
  colony: Colony | null,
  difficulty: DifficultyId,
): YearInfo | null {
  const data = book?.data;
  if (!book || !data || !colony) return null;
  const goals = seasonGoals(data.season).map((id) => {
    const goal = YEAR_GOALS[id];
    const met = data.met.includes(id);
    if (goal.kind !== 'workers') return { id, met, progress: null };
    const target = goal[difficulty];
    return { id, met, progress: { count: Math.min(colony.workers, target), goal: target } };
  });
  return {
    year: data.year,
    season: data.season,
    goals,
    records: data.records.toReversed(),
    unseen: book.unseen,
  };
}
