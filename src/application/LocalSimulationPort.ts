import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { EventBus, Unsubscribe } from '@domain/core/EventBus';
import type { EpochMs } from '@domain/core/units';
import type { Command } from '@domain/sim/Command';
import type { Simulation } from '@domain/sim/Simulation';
import type { SimulationDriver } from './SimulationDriver';
import type { Query, QueryResult, QueryResults, SimulationPort, TimeInfo } from './SimulationPort';

/** Runs the simulation on the main thread (enough for ~300 ants; ADR-0001). */
export class LocalSimulationPort implements SimulationPort, SimulationDriver {
  readonly #simulation: Simulation;
  readonly #events: EventBus;

  constructor(simulation: Simulation, events: EventBus) {
    this.#simulation = simulation;
    this.#events = events;
  }

  get stepMs(): number {
    return this.#simulation.stepMs;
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
    }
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
