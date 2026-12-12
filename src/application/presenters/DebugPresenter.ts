import type { RejectionCode } from '@domain/sim/Command';
import type { GamePhase } from '@domain/time/GamePhase';
import type { DiscardGapPolicy } from '../loop/DiscardGapPolicy';
import type { FrameStats } from '../loop/FrameStats';
import type { GameLoop } from '../loop/GameLoop';
import type { LoopSpeed } from '../loop/loopTiming';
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
  readonly lastRejection: RejectionCode | null;
}

export interface DebugPresenterDeps {
  readonly seed: number;
  readonly port: SimulationPort;
  readonly loop: GameLoop;
  readonly stats: FrameStats;
  readonly gaps: DiscardGapPolicy;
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
    const { port, loop, stats, gaps, seed } = deps;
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
      lastRejection,
    };
  }
}
