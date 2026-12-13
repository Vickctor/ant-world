import type { AntActivities } from '@domain/agents/AntActivity';
import type { NeedsEvaluator } from '@domain/colony/NeedsEvaluator';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { EventBus, Unsubscribe } from '@domain/core/EventBus';
import type { EpochMs } from '@domain/core/units';
import { TASK_HAUL, TASK_SCOUT } from '@domain/labor/AntAgents';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import type { Command } from '@domain/sim/Command';
import type { SaveGame } from '@domain/sim/SaveGame';
import type { Simulation } from '@domain/sim/Simulation';
import type { SaveSource } from './SaveService';
import type { SimulationDriver } from './SimulationDriver';
import type {
  AntDetail,
  ColonyInfo,
  FoodInfo,
  LaborInfo,
  Query,
  QueryResult,
  QueryResults,
  SimulationPort,
  TimeInfo,
} from './SimulationPort';
import type { SnapshotBuffer } from './SnapshotBuffer';

/** What the port answers from besides the simulation; the measurement scene has fewer. */
export interface LocalPortParts {
  readonly snapshots?: SnapshotBuffer | null;
  /** What moves the ants, to say what each one is doing. */
  readonly activities?: AntActivities | null;
  /** Works out the colony's meters. */
  readonly needs?: NeedsEvaluator | null;
  /** The colony's work (M1-06). */
  readonly labor?: ColonyLabor | null;
}

/** Runs the simulation on the main thread (enough for ~300 ants; ADR-0001). */
export class LocalSimulationPort implements SimulationPort, SimulationDriver, SaveSource {
  readonly snapshots: SnapshotBuffer | null;
  readonly #simulation: Simulation;
  readonly #events: EventBus;
  readonly #activities: AntActivities | null;
  readonly #needs: NeedsEvaluator | null;
  readonly #labor: ColonyLabor | null;
  /** The last food answer, kept while the garden's version stays the same. */
  #food: FoodInfo | null = null;

  constructor(simulation: Simulation, events: EventBus, parts: LocalPortParts = {}) {
    this.#simulation = simulation;
    this.#events = events;
    this.snapshots = parts.snapshots ?? null;
    this.#activities = parts.activities ?? null;
    this.#needs = parts.needs ?? null;
    this.#labor = parts.labor ?? null;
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
      case 'Needs': {
        const colony = this.#simulation.colony;
        return colony && this.#needs ? this.#needs.evaluate(colony) : null;
      }
      case 'Food':
        return this.#foodInfo();
      case 'Labor':
        return this.#laborInfo();
    }
  }

  #laborInfo(): LaborInfo | null {
    const labor = this.#labor;
    if (!labor) return null;
    const { agents, jobs, trips } = labor;
    let carrying = 0;
    for (let i = 0; i < agents.count; i++) {
      if (agents.carriedMg(i) > 0) carrying++;
    }
    const food = this.#simulation.food;
    return {
      scouts: agents.countTask(TASK_SCOUT),
      haulers: agents.countTask(TASK_HAUL),
      carrying,
      jobs: jobs.jobs.map((job) => ({
        id: job.id,
        kind: job.kind,
        food: food?.byId(job.target)?.kind ?? null,
        slots: job.slots,
        taken: job.taken,
      })),
      meanTripMs: trips.meanTripMs('haul'),
      trips: trips.trips('haul'),
    };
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

  #foodInfo(): FoodInfo | null {
    const food = this.#simulation.food;
    if (!food) return null;
    if (this.#food?.version !== food.version) {
      this.#food = {
        version: food.version,
        items: food.items.map((item) => ({
          id: item.id,
          kind: item.kind,
          scale: item.scale,
          x: item.x,
          z: item.z,
          yaw: item.yaw,
          spoiled: item.spoiled,
          left: item.leftShare,
        })),
      };
    }
    return this.#food;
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
      worldMs: clock.worldMs,
      phase: time.phase,
      bioScale: time.bioScale,
      bioScaleOverride: time.bioScaleOverride,
      worldScale: time.worldScale,
      worldScaleOverride: time.worldScaleOverride,
      offline: time.offline,
    };
  }
}
