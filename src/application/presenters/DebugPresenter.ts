import { BROOD_STAGES } from '@domain/colony/Brood';
import type { RejectionCode } from '@domain/sim/Command';
import { SNAPSHOT_VISUAL_BYTES } from '@domain/sim/RenderSnapshot';
import type { GamePhase } from '@domain/time/GamePhase';
import { REGION_SURFACE } from '@domain/world/Region';
import type { FrameStats } from '../loop/FrameStats';
import type { GameLoop } from '../loop/GameLoop';
import type { LoopSpeed } from '../loop/loopTiming';
import type { TimeKeeper } from '../loop/TimeKeeper';
import type { SaveService } from '../SaveService';
import type { SimulationPort } from '../SimulationPort';
import {
  type AphidsDebugModel,
  type BroodChamberDebugModel,
  type BroodDebugModel,
  type ClimateDebugModel,
  type ColonyDebugModel,
  type DayDebugModel,
  LAYING_FACTOR_KEYS,
  type LaborDebugModel,
  type SaveViewModel,
  type StartInfo,
} from './debugModels';
import { Presenter } from './Presenter';
import { type SeasonDebugModel, seasonDebug } from './seasonDebug';

export type {
  AphidsDebugModel,
  BroodChamberDebugModel,
  BroodDebugModel,
  ClimateDebugModel,
  ColonyDebugModel,
  DayDebugModel,
  LaborDebugModel,
  LayingFactorKey,
  SaveViewModel,
  StartInfo,
} from './debugModels';
export { LAYING_FACTOR_KEYS } from './debugModels';

export interface DebugViewModel {
  readonly seed: number;
  readonly paused: boolean;
  readonly speed: LoopSpeed;
  readonly phase: GamePhase;
  readonly bioScale: number;
  readonly bioScaleOverride: number | null;
  readonly worldScale: number;
  readonly worldScaleOverride: number | null;
  readonly tick: number;
  readonly simMs: number;
  readonly bioMs: number;
  /** The garden's time (epoch ms), and how far it is ahead of the game's wall time. */
  readonly worldMs: number;
  readonly worldAheadMs: number;
  readonly stateHash: number;
  readonly fps: number;
  readonly frameMs: number;
  readonly simCostMs: number;
  readonly simCostMaxMs: number;
  readonly stepsPerFrame: number;
  readonly gapCount: number;
  readonly lastGapMs: number;
  readonly clockBackCount: number;
  readonly lastClockBackMs: number;
  /** How far the game's wall time runs ahead of the machine's clock. */
  readonly clockOffsetMs: number;
  readonly lastRejection: RejectionCode | null;
  readonly start: StartInfo;
  /** Null where nothing is saved (tests, the measurement scene). */
  readonly save: SaveViewModel | null;
  /** Null without a colony. */
  readonly colony: ColonyDebugModel | null;
  /** Food in the garden, and how much of it has spoiled; null without a garden. */
  readonly food: { readonly count: number; readonly spoiled: number } | null;
  /** The colony's work outside (M1-06); null without it. */
  readonly labor: LaborDebugModel | null;
  /** The aphids on the garden's plants, all together (M1-07); null without a garden. */
  readonly aphids: AphidsDebugModel | null;
  /** The weather and the soil (M1-09); null without a garden. */
  readonly climate: ClimateDebugModel | null;
  /** The time of day (M1-12); null without a garden. */
  readonly day: DayDebugModel | null;
  /** The game's year (M4-01). */
  readonly season: SeasonDebugModel | null;
  /** The young and the queen's laying (M2-01); null without a colony. */
  readonly brood: BroodDebugModel | null;
}

export interface DebugPresenterDeps {
  readonly seed: number;
  readonly port: SimulationPort;
  readonly loop: GameLoop;
  readonly stats: FrameStats;
  /** The absences: how many, and how long the last one was. */
  readonly gaps: { readonly count: number; readonly lastGapMs: number };
  readonly time: TimeKeeper;
  readonly start: StartInfo;
  readonly saves: SaveService | null;
}

/** Data of the `/?debug` panel: loop state, clocks, performance, state hash. */
export class DebugPresenter extends Presenter<DebugViewModel> {
  readonly #deps: DebugPresenterDeps;
  #lastRejection: RejectionCode | null = null;

  constructor(deps: DebugPresenterDeps) {
    super(DebugPresenter.#build(deps, null, null));
    this.#deps = deps;
    deps.port.on('CommandRejected', (event) => {
      this.#lastRejection = event.reason;
    });
  }

  protected compute(previous: DebugViewModel): DebugViewModel {
    return DebugPresenter.#build(this.#deps, this.#lastRejection, previous);
  }

  static #build(
    deps: DebugPresenterDeps,
    lastRejection: RejectionCode | null,
    previous: DebugViewModel | null,
  ): DebugViewModel {
    const { port, loop, stats, gaps, seed, time: keeper, start, saves } = deps;
    const time = port.query({ type: 'Time' });
    return {
      seed,
      paused: loop.paused,
      speed: loop.speed,
      phase: time.phase,
      bioScale: time.bioScale,
      bioScaleOverride: time.bioScaleOverride,
      worldScale: time.worldScale,
      worldScaleOverride: time.worldScaleOverride,
      tick: time.tick,
      simMs: time.simMs,
      bioMs: time.bioMs,
      worldMs: time.worldMs,
      worldAheadMs: time.worldMs - time.wallMs,
      stateHash: port.query({ type: 'StateHash' }),
      fps: stats.framesPerSecond,
      frameMs: stats.averageFrameMs,
      simCostMs: stats.averageSimMs,
      simCostMaxMs: stats.maxSimMs,
      stepsPerFrame: stats.averageSteps,
      gapCount: gaps.count,
      lastGapMs: gaps.lastGapMs,
      clockBackCount: keeper.anomalies,
      lastClockBackMs: keeper.lastAnomalyMs,
      clockOffsetMs: keeper.clockOffsetMs,
      lastRejection,
      start,
      save: saves ? { ...saves.stats } : null,
      colony: DebugPresenter.#colony(port, previous?.colony ?? null),
      food: DebugPresenter.#food(port, previous?.food ?? null),
      labor: DebugPresenter.#labor(port, previous?.labor ?? null),
      aphids: DebugPresenter.#aphids(port, previous?.aphids ?? null),
      climate: DebugPresenter.#climate(port, previous?.climate ?? null),
      day: DebugPresenter.#day(port, previous?.day ?? null),
      season: seasonDebug(port, previous?.season ?? null),
      brood: DebugPresenter.#brood(port, previous?.brood ?? null),
    };
  }

  static #brood(port: SimulationPort, previous: BroodDebugModel | null): BroodDebugModel | null {
    const info = port.query({ type: 'Brood' });
    if (!info) return null;
    const round = (v: number, step: number) => Math.round(v / step) * step;
    const factors = LAYING_FACTOR_KEYS.map((key) => ({
      key,
      value: round(info.laying[key], key === 'size' ? 0.1 : 0.01),
    }));
    const next: BroodDebugModel = {
      eggs: info.eggs,
      larvae: info.larvae,
      pupae: info.pupae,
      ants: info.ants,
      room: info.room,
      perDay: round(info.laying.perDay, 0.1),
      factors,
      warmth: round(info.warmth, 0.01),
      fed: round(info.fed, 0.01),
      nurses: info.nurses,
      nursesWanted: info.nursesWanted,
      care: round(info.care, 0.01),
      chambers: info.chambers.map(({ zone, depthMm, moisture }) => ({
        depthMm: Math.round(depthMm),
        moisture: moisture === null ? null : round(moisture, 0.01),
        sites: BROOD_STAGES.filter((stage) => info.sites[stage] === zone),
        young: info.cohorts.reduce((n, c) => (c.zone === zone ? n + c.count : n), 0),
      })),
    };
    return previous &&
      previous.eggs === next.eggs &&
      previous.larvae === next.larvae &&
      previous.pupae === next.pupae &&
      previous.ants === next.ants &&
      previous.room === next.room &&
      previous.perDay === next.perDay &&
      previous.warmth === next.warmth &&
      previous.fed === next.fed &&
      previous.nurses === next.nurses &&
      previous.nursesWanted === next.nursesWanted &&
      previous.care === next.care &&
      previous.factors.every((f, i) => f.value === next.factors[i]?.value) &&
      sameChambers(previous.chambers, next.chambers)
      ? previous
      : next;
  }

  static #day(port: SimulationPort, previous: DayDebugModel | null): DayDebugModel | null {
    const info = port.query({ type: 'Day' });
    if (!info) return null;
    const round = (v: number) => Math.round(v * 100) / 100;
    const next: DayDebugModel = {
      minute: Math.floor(info.minuteOfDay),
      phase: info.phase,
      held: info.overrideMin !== null,
      dew: round(info.dew),
      outsideShare: round(info.outsideShare),
      middayRest: info.middayRest,
      follow: info.follow,
    };
    return previous &&
      previous.minute === next.minute &&
      previous.phase === next.phase &&
      previous.held === next.held &&
      previous.dew === next.dew &&
      previous.outsideShare === next.outsideShare &&
      previous.middayRest === next.middayRest &&
      previous.follow === next.follow
      ? previous
      : next;
  }

  static #climate(
    port: SimulationPort,
    previous: ClimateDebugModel | null,
  ): ClimateDebugModel | null {
    const weather = port.query({ type: 'Weather' });
    const moisture = port.query({ type: 'Moisture' });
    if (!weather || !moisture) return null;
    let sum = 0;
    for (const v of moisture.surface) sum += v;
    const round = (v: number) => Math.round(v * 100) / 100;
    const next: ClimateDebugModel = {
      kind: weather.kind,
      forced: weather.forced,
      ground: round(sum / Math.max(1, moisture.surface.length)),
      brood: round(moisture.brood),
      store: round(moisture.store),
    };
    return previous &&
      previous.kind === next.kind &&
      previous.forced === next.forced &&
      previous.ground === next.ground &&
      previous.brood === next.brood &&
      previous.store === next.store
      ? previous
      : next;
  }

  static #aphids(port: SimulationPort, previous: AphidsDebugModel | null): AphidsDebugModel | null {
    const info = port.query({ type: 'Aphids' });
    if (!info) return null;
    let count = 0;
    let honeydew = 0;
    let known = 0;
    for (const colony of info.colonies) {
      count += colony.count;
      honeydew += colony.honeydewMg;
      if (colony.known) known++;
    }
    const next: AphidsDebugModel = {
      count,
      honeydewMg: Math.round(honeydew * 100) / 100,
      known,
      plants: info.colonies.length,
    };
    return previous &&
      previous.count === next.count &&
      previous.honeydewMg === next.honeydewMg &&
      previous.known === next.known &&
      previous.plants === next.plants
      ? previous
      : next;
  }

  static #labor(port: SimulationPort, previous: LaborDebugModel | null): LaborDebugModel | null {
    const info = port.query({ type: 'Labor' });
    if (!info) return null;
    const waste = port.query({ type: 'Waste' });
    const next: LaborDebugModel = {
      scouts: info.scouts,
      haulers: info.haulers,
      tenders: info.tenders,
      carrying: info.carrying,
      jobs: info.jobs.length,
      trips: info.trips.haul.count,
      meanTripMs: info.trips.haul.meanMs,
      tendTrips: info.trips.tendAphids.count,
      meanTendTripMs: info.trips.tendAphids.meanMs,
      cleaners: info.cleaners,
      cleanTrips: info.trips.cleanNest.count,
      meanCleanTripMs: info.trips.cleanNest.meanMs,
      wasteNestMg: Math.round((waste?.nestMg ?? 0) * 100) / 100,
      wasteMiddenMg: Math.round((waste?.middenMg ?? 0) * 100) / 100,
    };
    return previous &&
      previous.scouts === next.scouts &&
      previous.haulers === next.haulers &&
      previous.tenders === next.tenders &&
      previous.carrying === next.carrying &&
      previous.jobs === next.jobs &&
      previous.trips === next.trips &&
      previous.meanTripMs === next.meanTripMs &&
      previous.tendTrips === next.tendTrips &&
      previous.meanTendTripMs === next.meanTendTripMs &&
      previous.cleaners === next.cleaners &&
      previous.cleanTrips === next.cleanTrips &&
      previous.meanCleanTripMs === next.meanCleanTripMs &&
      previous.wasteNestMg === next.wasteNestMg &&
      previous.wasteMiddenMg === next.wasteMiddenMg
      ? previous
      : next;
  }

  static #food(port: SimulationPort, previous: DebugViewModel['food']): DebugViewModel['food'] {
    const info = port.query({ type: 'Food' });
    if (!info) return null;
    let spoiled = 0;
    for (const item of info.items) if (item.spoiled) spoiled++;
    const count = info.total ?? info.items.length;
    return previous?.count === count && previous.spoiled === spoiled
      ? previous
      : { count, spoiled };
  }

  /** The previous object when nothing changed, so the panel does not redraw the list. */
  static #colony(port: SimulationPort, previous: ColonyDebugModel | null): ColonyDebugModel | null {
    const info = port.query({ type: 'Colony' });
    if (!info) return null;
    const queen = info.ants.find((ant) => ant.caste === 'queen')?.name ?? null;
    const workers = info.ants.filter((ant) => ant.caste === 'worker').map((ant) => ant.name);
    let outside = 0;
    const snapshot = port.snapshots?.current;
    if (snapshot) {
      for (let i = 0; i < snapshot.antCount; i++) {
        if (snapshot.antVisual[i * SNAPSHOT_VISUAL_BYTES] === REGION_SURFACE) outside++;
      }
    }
    if (
      previous &&
      previous.queen === queen &&
      previous.outside === outside &&
      previous.workers.length === workers.length &&
      previous.workers.every((name, i) => name === workers[i])
    ) {
      return previous;
    }
    return { queen, workers, outside };
  }
}

function sameChambers(
  a: readonly BroodChamberDebugModel[],
  b: readonly BroodChamberDebugModel[],
): boolean {
  return (
    a.length === b.length &&
    a.every((x, i) => {
      const y = b[i];
      return (
        y !== undefined &&
        x.depthMm === y.depthMm &&
        x.moisture === y.moisture &&
        x.young === y.young &&
        x.sites.join() === y.sites.join()
      );
    })
  );
}
