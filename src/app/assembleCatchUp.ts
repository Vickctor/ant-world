import { AbsenceJournal } from '@application/catchup/AbsenceJournal';
import { CatchUpGapPolicy } from '@application/catchup/CatchUpGapPolicy';
import type { CatchUpPlan } from '@application/catchup/CatchUpPlan';
import { LocalAwayDriver } from '@application/catchup/LocalAwayDriver';
import type { WallClock } from '@application/ports/WallClock';
import type { SimulationDriver } from '@application/SimulationDriver';
import type { SimulationPort } from '@application/SimulationPort';
import { AWAY_BALANCE } from '@content/balance/away';
import { JOURNAL_BALANCE } from '@content/balance/journal';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { Simulation } from '@domain/sim/Simulation';
import { BASE_STEP_MS } from '@domain/sim/timing';
import type { ColonyWork } from './colonyLabor';

export interface CatchUpInput {
  readonly simulation: Simulation;
  /** The port the live steps go to, and the journal reads the colony from. */
  readonly port: SimulationPort & SimulationDriver;
  readonly difficulty: DifficultyPolicy;
  readonly work: ColonyWork;
  readonly clock: WallClock;
  readonly onDone: (plan: CatchUpPlan) => void;
}

/**
 * The catch-up of an absence (M2-05, ADR-0037): the gap policy, its driver, and the journal
 * that writes the absence's summary (M2-06, ADR-0038).
 */
export function assembleCatchUp(input: CatchUpInput): {
  readonly gaps: CatchUpGapPolicy;
  readonly journal: AbsenceJournal;
} {
  const { work } = input;
  const driver = new LocalAwayDriver({
    simulation: input.simulation,
    live: input.port,
    difficulty: input.difficulty,
    work: {
      away: work.away.labor,
      reseater: work.away.reseater,
      tending: work.tending,
      ants: work.live,
    },
  });
  const { simulation } = input;
  const journal = new AbsenceJournal({
    port: input.port,
    tally: work.tally,
    keep: (record) => simulation.recordAbsence(record),
    rules: JOURNAL_BALANCE,
  });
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
