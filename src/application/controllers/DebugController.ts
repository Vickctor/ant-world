import type { GamePhase } from '@domain/time/GamePhase';
import type { GameLoop } from '../loop/GameLoop';
import type { LoopSpeed } from '../loop/loopTiming';
import type { SimulationPort } from '../SimulationPort';

/** Debug panel actions. Model changes go through commands; loop controls act on the loop. */
export class DebugController {
  readonly #port: SimulationPort;
  readonly #loop: GameLoop;

  constructor(port: SimulationPort, loop: GameLoop) {
    this.#port = port;
    this.#loop = loop;
  }

  togglePause(): void {
    this.#loop.setPaused(!this.#loop.paused);
  }

  /** One 20 ms step while paused. */
  step(): void {
    if (this.#loop.paused) {
      this.#loop.stepOnce();
    }
  }

  setSpeed(speed: LoopSpeed): void {
    this.#loop.setSpeed(speed);
  }

  /** Biological accelerator; `null` returns to the phase's own tempo. */
  setBioScale(scale: number | null): void {
    this.#port.send({ type: 'DebugSetBioScale', scale });
  }

  setPhase(phase: GamePhase): void {
    this.#port.send({ type: 'DebugSetPhase', phase });
  }
}
