import type { AntActivities } from '@domain/agents/AntActivity';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { EventBus, Unsubscribe } from '@domain/core/EventBus';
import type { EpochMs } from '@domain/core/units';
import type { Command } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { Simulation } from '@domain/sim/Simulation';
import type { SaveSource } from './SaveService';
import type { SimulationDriver } from './SimulationDriver';
import type {
  AntDetail,
  ColonyInfo,
  Query,
  QueryResult,
  QueryResults,
  SimulationPort,
  TimeInfo,
} from './SimulationPort';
import type { SnapshotBuffer } from './SnapshotBuffer';

/** Runs the simulation on the main thread (enough for ~300 ants; ADR-0001). */
export class LocalSimulationPort implements SimulationPort, SimulationDriver, SaveSource {
  readonly snapshots: SnapshotBuffer | null;
  readonly #simulation: Simulation;
  readonly #events: EventBus;
  readonly #activities: AntActivities | null;

  /** `activities`: what moves the ants, to say what each one is doing. */
  constructor(
    simulation: Simulation,
    events: EventBus,
    snapshots: SnapshotBuffer | null = null,
    activities: AntActivities | null = null,
  ) {
    this.#simulation = simulation;
    this.#events = events;
    this.snapshots = snapshots;
    this.#activities = activities;
  }

  get stepMs(): number {
    return this.#simulation.stepMs;
  }

  get tick(): number {
    return this.#simulation.clock.tick;
  }

  save(): SaveGame {
    return this.#simulation.save();
  }

  stateHash(): number {
    return this.#simulation.stateHash();
  }

  send(command: Command): void {
    this.#simulation.enqueue(command);
  }

  query<Q extends Query>(query: Q): QueryResult<Q> {
    return this.#answer(query) as QueryResult<Q>;
  }

  on<K extends DomainEventType>(type: K, handler: (event: DomainEventOf<K>) => void): Unsubscribe {
    return this.#events.on(type, handler);
  }

  step(wallMs: EpochMs): void {
    this.#simulation.step(wallMs);
    this.snapshots?.advanceClock(this.#simulation.clock.simMs);
  }

  flushEvents(): void {
    this.#events.flush();
  }

  #answer(query: Query): QueryResults[Query['type']] {
    switch (query.type) {
      case 'Time':
        return this.#timeInfo();
      case 'StateHash':
        return this.#simulation.stateHash();
      case 'Colony':
        return this.#colonyInfo();
      case 'Ant':
        return this.#antDetail(query.id);
    }
  }

  #antDetail(id: number): AntDetail | null {
    const ant = this.#simulation.colony?.population.byId(id);
    if (!ant) return null;
    return {
      id: ant.id,
      caste: ant.caste,
      name: ant.name,
      bornAt: ant.bornAt,
      activity: this.#activities?.activityOf(id) ?? null,
    };
  }

  #colonyInfo(): ColonyInfo | null {
    const colony = this.#simulation.colony;
    if (!colony) return null;
    return {
      ants: colony.population.agents.map(({ id, caste, name, bornAt }) => ({
        id,
        caste,
        name,
        bornAt,
      })),
    };
  }

  #timeInfo(): TimeInfo {
    const { clock, time } = this.#simulation;
    return {
      tick: clock.tick,
      simMs: clock.simMs,
      bioMs: clock.bioMs,
      wallMs: clock.wallMs,
      phase: time.phase,
      bioScale: time.bioScale,
      bioScaleOverride: time.bioScaleOverride,
      offline: time.offline,
    };
  }
}
