import { AwayTally } from '@application/catchup/AwayTally';
import { CatchUpGapPolicy } from '@application/catchup/CatchUpGapPolicy';
import type { CatchUpPlan } from '@application/catchup/CatchUpPlan';
import { LocalAwayDriver } from '@application/catchup/LocalAwayDriver';
import type { WallClock } from '@application/ports/WallClock';
import type { SimulationDriver } from '@application/SimulationDriver';
import { AWAY_BALANCE } from '@content/balance/away';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { Simulation } from '@domain/sim/Simulation';
import { BASE_STEP_MS } from '@domain/sim/timing';
import type { ColonyWork } from './colonyLabor';

export interface CatchUpInput {
  readonly simulation: Simulation;
  readonly live: SimulationDriver;
  readonly difficulty: DifficultyPolicy;
  readonly work: ColonyWork;
  readonly clock: WallClock;
  readonly onDone: (plan: CatchUpPlan) => void;
}

/** The catch-up of an absence (M2-05, ADR-0037): the gap policy, its driver and journal. */
export function assembleCatchUp(input: CatchUpInput): {
  readonly gaps: CatchUpGapPolicy;
  readonly journal: AwayTally;
} {
  const { work } = input;
  const driver = new LocalAwayDriver({
    simulation: input.simulation,
    live: input.live,
    difficulty: input.difficulty,
    work: {
      away: work.away.labor,
      reseater: work.away.reseater,
      tending: work.tending,
      ants: work.live,
    },
  });
  const journal = new AwayTally();
  const gaps = new CatchUpGapPolicy({
    driver,
    clock: input.clock,
    journal,
    balance: AWAY_BALANCE,
    liveStepMs: BASE_STEP_MS,
    onDone: input.onDone,
  });
  return { gaps, journal };
}
