import type { EventSink } from '@domain/core/DomainEvent';
import type { EpochMs } from '@domain/core/units';
import type { DifficultyPolicy } from '@domain/difficulty/DifficultyPolicy';
import type { AgentLabor } from '@domain/labor/AgentLabor';
import type { AgentReseater } from '@domain/labor/away/AgentReseater';
import type { ThroughputLabor } from '@domain/labor/away/ThroughputLabor';
import type { TendingSwitch } from '@domain/labor/TendingSwitch';
import type { Simulation } from '@domain/sim/Simulation';
import type { SimulationDriver } from '../SimulationDriver';
import type { AwayDriver } from './AwayDriver';

export interface LocalAwayParts {
  readonly simulation: Simulation;
  readonly live: SimulationDriver;
  readonly difficulty: Pick<DifficultyPolicy, 'maxAwayMs' | 'heldThroughAbsence'>;
  /** The colony's work, where it has one (from M1-06). */
  readonly work: {
    readonly away: ThroughputLabor;
    readonly reseater: AgentReseater;
    readonly tending: TendingSwitch;
    readonly ants: AgentLabor;
  } | null;
}

/** The model in this tab, driven by a catch-up (M2-05, ADR-0037). */
export class LocalAwayDriver implements AwayDriver {
  readonly live: SimulationDriver;
  readonly #parts: LocalAwayParts;

  constructor(parts: LocalAwayParts) {
    this.#parts = parts;
    this.live = parts.live;
  }

  get wallMs(): number {
    return this.#parts.simulation.clock.wallMs;
  }

  get simulated(): boolean {
    return this.#parts.simulation.time.offline === 'simulated';
  }

  get maxAwayMs(): number | null {
    return this.#parts.difficulty.maxAwayMs;
  }

  begin(): void {
    const work = this.#parts.work;
    if (!work) return;
    const colony = this.#parts.simulation.colony;
    if (colony) colony.heldWorkers = this.#parts.difficulty.heldThroughAbsence(colony.workers);
    work.away.begin();
    work.tending.use(work.away);
  }

  rest(wallMs: EpochMs, events: EventSink): void {
    this.#parts.simulation.rest(wallMs, events);
  }

  step(wallMs: EpochMs, dtMs: number, events: EventSink): void {
    this.#parts.simulation.stepAway(wallMs, dtMs, events);
  }

  end(): void {
    const { simulation, work } = this.#parts;
    if (!work) return;
    work.tending.use(null);
    const { colony, food, clock } = simulation;
    if (colony) colony.heldWorkers = 0;
    if (!colony || !food) return;
    work.reseater.reseat(colony, food, work.away);
    // Both snapshots: the view does not blend the ants from where they stood before.
    work.ants.writeSnapshot(clock.tick, clock.simMs, colony.corpses);
    work.ants.writeSnapshot(clock.tick, clock.simMs, colony.corpses);
  }
}
