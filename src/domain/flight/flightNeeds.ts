import type { NeedsEvaluator } from '../colony/NeedsEvaluator';
import type { DifficultyId } from '../difficulty/DifficultyPolicy';
import type { UpgradeId } from '../projects/Upgrade';
import type { SimState } from '../sim/SimState';
import type { FlightBalance } from './FlightBalance';

export const FLIGHT_NEEDS = ['winters', 'workers', 'queen', 'plenty', 'nursery'] as const;
/** What the colony needs to raise winged ants: its age, its size, its queen, its stores, its nursery. */
export type FlightNeed = (typeof FLIGHT_NEEDS)[number];

/** Each need, how far it is, and whether it is met. */
export interface FlightNeeds {
  /** The winters lived through; the goal is 0 where none is asked for. */
  readonly winters: { readonly met: boolean; readonly count: number; readonly goal: number };
  readonly workers: { readonly met: boolean; readonly count: number; readonly goal: number };
  readonly queen: { readonly met: boolean; readonly grownUp: boolean; readonly strong: boolean };
  readonly plenty: { readonly met: boolean; readonly hours: number; readonly goal: number };
  readonly nursery: {
    readonly met: boolean;
    readonly chambers: number;
    readonly goal: number;
    /** The upgrades still to be made. */
    readonly missing: readonly UpgradeId[];
  };
}

const BIO_DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

/** Whether both stores are plentiful now. */
export function plentiful(
  { colony }: Pick<SimState, 'colony'>,
  needs: NeedsEvaluator,
  { needs: { plenty } }: FlightBalance,
): boolean {
  if (!colony) return false;
  const least = Math.min(needs.levelOf(colony, 'sugar'), needs.levelOf(colony, 'protein'));
  return least >= plenty.level;
}

/** How the colony stands with what it needs to raise winged ants; null without a colony. */
export function flightNeeds(state: SimState, { needs }: FlightBalance): FlightNeeds | null {
  const { colony, flight, clock, zones } = state;
  if (!colony || !flight) return null;
  const mode: DifficultyId = state.config.difficulty;
  const queen = colony.queen;
  const grownUp = queen !== null && clock.bioMs - queen.bornAt >= needs.queen.ageDays * BIO_DAY_MS;
  const strong = queen !== null && queen.condition >= needs.queen.strength;
  const since = flight.plentySince;
  const hours = since === null ? 0 : (clock.worldMs - since) / HOUR_MS;
  const chambers = zones?.list.filter(({ purpose }) => purpose === 'brood').length ?? 0;
  const missing = needs.upgrades.filter((id) => !colony.projects.done(id));
  const goal = needs.workers[mode];
  // The colony's years turn in the spring.
  const winters = (state.year?.data?.year ?? 1) - 1;
  return {
    winters: { met: winters >= needs.winters[mode], count: winters, goal: needs.winters[mode] },
    workers: { met: colony.workers >= goal, count: colony.workers, goal },
    queen: { met: grownUp && strong, grownUp, strong },
    plenty: { met: hours >= needs.plenty.hours, hours, goal: needs.plenty.hours },
    nursery: {
      met: missing.length === 0 && chambers >= needs.broodChambers,
      ...{ chambers, goal: needs.broodChambers, missing },
    },
  };
}

export function allMet(needs: FlightNeeds): boolean {
  return FLIGHT_NEEDS.every((id) => needs[id].met);
}
