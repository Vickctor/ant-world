import type { AntActivity } from '@domain/agents/AntActivity';
import type { Caste } from '@domain/colony/Ant';
import type { NeedsReport } from '@domain/colony/NeedsEvaluator';
import type { DomainEventOf, DomainEventType } from '@domain/core/DomainEvent';
import type { Unsubscribe } from '@domain/core/EventBus';
import type { BioMs, EpochMs, SimMs } from '@domain/core/units';
import type { JobKind } from '@domain/labor/WorkKind';
import type { Command } from '@domain/sim/Command';
import type { GamePhase } from '@domain/time/GamePhase';
import type { TimePolicy } from '@domain/time/TimePolicy';
import type { FoodKind } from '@domain/world/FoodItem';
import type { SnapshotBuffer } from './SnapshotBuffer';

/** Time settings and clocks, as plain data. */
export interface TimeInfo {
  readonly tick: number;
  readonly simMs: SimMs;
  readonly bioMs: BioMs;
  readonly wallMs: EpochMs;
  /** The garden's time (M1-05). */
  readonly worldMs: EpochMs;
  readonly phase: GamePhase;
  readonly bioScale: number;
  readonly bioScaleOverride: number | null;
  readonly worldScale: number;
  readonly worldScaleOverride: number | null;
  readonly offline: TimePolicy['offline'];
}

/** One ant of the colony, as plain data. */
export interface AntInfo {
  readonly id: number;
  readonly caste: Caste;
  readonly name: string;
  readonly bornAt: BioMs;
}

/** The colony's ants, as plain data, in the order they joined (the queen first). */
export interface ColonyInfo {
  readonly ants: readonly AntInfo[];
}

/** One ant and what it is doing now, for its card (M1-03). */
export interface AntDetail extends AntInfo {
  /** Null while nothing moves it. */
  readonly activity: AntActivity | null;
}

/** A piece of food in the garden, as plain data for the 3D view (M1-05). */
export interface FoodItemInfo {
  readonly id: number;
  readonly kind: FoodKind;
  readonly scale: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly spoiled: boolean;
  /** How much of it is left, 1 when untouched (the ants take from it, M1-06). */
  readonly left: number;
}

/** The garden's food; `version` changes whenever the list or an item's look does. */
export interface FoodInfo {
  readonly version: number;
  readonly items: readonly FoodItemInfo[];
}

/** One job on the colony's board, as plain data. */
export interface JobInfo {
  readonly id: number;
  readonly kind: JobKind;
  /** The food it is about, if it still lies there. */
  readonly food: FoodKind | null;
  readonly slots: number;
  readonly taken: number;
}

/** The colony's work at a glance (M1-06): who is out, the jobs, the trip times. */
export interface LaborInfo {
  /** Workers scouting the garden. */
  readonly scouts: number;
  /** Workers on a job (on their way, at the food, carrying, handing over). */
  readonly haulers: number;
  /** Workers carrying food home now. */
  readonly carrying: number;
  readonly jobs: readonly JobInfo[];
  /** The average trip, ms; null before the first. */
  readonly meanTripMs: number | null;
  readonly trips: number;
}

/** Serializable read requests, so the simulation can later move to a worker unchanged. */
export type Query =
  | { readonly type: 'Time' }
  | { readonly type: 'StateHash' }
  | { readonly type: 'Colony' }
  | { readonly type: 'Ant'; readonly id: number }
  | { readonly type: 'Needs' }
  | { readonly type: 'Food' }
  | { readonly type: 'Labor' };

export interface QueryResults {
  readonly Time: TimeInfo;
  readonly StateHash: number;
  /** Null where there is no colony (the measurement scene). */
  readonly Colony: ColonyInfo | null;
  /** Null when there is no such ant. */
  readonly Ant: AntDetail | null;
  /** The colony's meters, worked out from its stores (M1-04); null without a colony. */
  readonly Needs: NeedsReport | null;
  /** The same object while nothing changed; null without a garden. */
  readonly Food: FoodInfo | null;
  /** Null where the ants do not work (the measurement scene). */
  readonly Labor: LaborInfo | null;
}

export type QueryResult<Q extends Query> = QueryResults[Q['type']];

/**
 * The only way views and controllers reach the model: commands in, queries and events out.
 * Views never hold live model objects; the 3D view reads the ants from the render snapshots.
 */
export interface SimulationPort {
  /** The last two render snapshots; null where nothing is simulated to draw yet. */
  readonly snapshots: SnapshotBuffer | null;
  /** Queues a command for the next tick; a rejection arrives as a `CommandRejected` event. */
  send(command: Command): void;
  query<Q extends Query>(query: Q): QueryResult<Q>;
  on<K extends DomainEventType>(type: K, handler: (event: DomainEventOf<K>) => void): Unsubscribe;
}
