import { NEEDS_BALANCE } from '@content/balance/needs';
import { YEAR_BALANCE, YEAR_GOALS } from '@content/balance/yearGoals';
import type { Colony } from '../colony/Colony';
import { CHRONICLE_KINDS, type ChronicleEntry } from '../journal/ChronicleEntry';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import { YEAR_GOAL_IDS, type YearGoalId } from './YearBook';

/**
 * Follows the colony through its year (M10-10): notes the season's goals as they are met, and
 * closes the season when the next one begins. Live and away run the same code.
 */
export class YearSystem implements SimSystem {
  readonly id = 'year';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #species: SpeciesProfile;

  constructor(species: SpeciesProfile) {
    this.#species = species;
  }

  update({ state }: SystemContext): void {
    const { year: book, season: clock, colony } = state;
    if (!book || !clock || !colony) return;
    const now = state.clock.worldMs;
    const season = clock.seasonAt(now);
    const data = book.data;
    if (!data) {
      book.begin(season, now);
      return;
    }
    if (data.season === season) {
      for (const id of seasonGoals(data.season)) {
        // The queen's goal is judged only when the winter ends.
        if (YEAR_GOALS[id].kind !== 'queen' && this.#met(state, colony, id)) book.meet(id);
      }
      return;
    }
    const goals = seasonGoals(data.season).map((id) => ({
      id,
      met: data.met.includes(id) || this.#met(state, colony, id),
    }));
    const lines = importantLines(state.chronicle.log.entries, data.sinceWorldMs);
    book.turn({ goals, workers: colony.workers, lines }, season, now);
  }

  #met(state: SimState, colony: Colony, id: YearGoalId): boolean {
    const goal = YEAR_GOALS[id];
    const target = goal[state.config.difficulty];
    if (goal.kind === 'workers') return colony.workers >= target;
    if (goal.kind === 'queen') return colony.queen !== null;
    return (['sugar', 'protein'] as const).every((resource) => {
      const day = this.#species.dailyUse(colony.population, colony.brood, resource);
      return colony.stores.amount(resource) >= day * NEEDS_BALANCE.fullBioDays * target;
    });
  }
}

export function seasonGoals(season: string): YearGoalId[] {
  return YEAR_GOAL_IDS.filter((id) => YEAR_GOALS[id].season === season);
}

/** The season's most important lines (the chronicle's kinds in their order), oldest first. */
function importantLines(entries: readonly ChronicleEntry[], since: number): ChronicleEntry[] {
  return entries
    .filter((entry) => entry.worldMs >= since)
    .sort((a, b) => CHRONICLE_KINDS.indexOf(a.kind) - CHRONICLE_KINDS.indexOf(b.kind))
    .slice(0, YEAR_BALANCE.lines)
    .sort((a, b) => a.worldMs - b.worldMs);
}
