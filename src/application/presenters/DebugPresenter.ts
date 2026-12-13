import type { RejectionCode } from '@domain/sim/Command';
import type { GamePhase } from '@domain/time/GamePhase';
import type { DiscardGapPolicy } from '../loop/DiscardGapPolicy';
import type { FrameStats } from '../loop/FrameStats';
import type { GameLoop } from '../loop/GameLoop';
import type { LoopSpeed } from '../loop/loopTiming';
import type { TimeKeeper } from '../loop/TimeKeeper';
import type { SaveProblem } from '../ports/SaveRepository';
import type { SaveService } from '../SaveService';
import type { SimulationPort } from '../SimulationPort';
import { Presenter } from './Presenter';

export interface DebugViewModel {
  readonly seed: number;
  readonly paused: boolean;
  readonly speed: LoopSpeed;
  readonly phase: GamePhase;
  readonly bioScale: number;
  readonly bioScaleOverride: number | null;
  readonly tick: number;
  readonly simMs: number;
  readonly bioMs: number;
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
}

/** How this session began: a new game, or which save it continues. */
export interface StartInfo {
  readonly source: 'new' | 'save';
  /** 0: the latest save; 1, 2…: an older copy. */
  readonly copy: number;
  readonly problems: readonly SaveProblem[];
  readonly loadMs: number;
  /** Tick and state hash right after loading, before the first step. */
  readonly tick: number;
  readonly hash: number;
}

export interface SaveViewModel {
  readonly count: number;
  readonly failures: number;
  readonly tick: number;
  readonly hash: number;
  readonly savedAt: number;
  readonly snapshotMs: number;
  readonly writeMs: number;
  readonly bytes: number;
}

export interface DebugPresenterDeps {
  readonly seed: number;
  readonly port: SimulationPort;
  readonly loop: GameLoop;
  readonly stats: FrameStats;
  readonly gaps: DiscardGapPolicy;
  readonly time: TimeKeeper;
  readonly start: StartInfo;
  readonly saves: SaveService | null;
}

/** Data of the `/?debug` panel: loop state, clocks, performance, state hash. */
export class DebugPresenter extends Presenter<DebugViewModel> {
  readonly #deps: DebugPresenterDeps;
  #lastRejection: RejectionCode | null = null;

  constructor(deps: DebugPresenterDeps) {
    super(DebugPresenter.#build(deps, null));
    this.#deps = deps;
    deps.port.on('CommandRejected', (event) => {
      this.#lastRejection = event.reason;
    });
  }

  protected compute(): DebugViewModel {
    return DebugPresenter.#build(this.#deps, this.#lastRejection);
  }

  static #build(deps: DebugPresenterDeps, lastRejection: RejectionCode | null): DebugViewModel {
    const { port, loop, stats, gaps, seed, time: keeper, start, saves } = deps;
    const time = port.query({ type: 'Time' });
    return {
      seed,
      paused: loop.paused,
      speed: loop.speed,
      phase: time.phase,
      bioScale: time.bioScale,
      bioScaleOverride: time.bioScaleOverride,
      tick: time.tick,
      simMs: time.simMs,
      bioMs: time.bioMs,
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
    };
  }
}
