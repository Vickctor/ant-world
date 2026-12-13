import type { WeatherKind } from '@domain/climate/Weather';
import type { GamePhase } from '@domain/time/GamePhase';
import type { FoodKind } from '@domain/world/FoodItem';
import type { GameLoop } from '../loop/GameLoop';
import type { LoopSpeed } from '../loop/loopTiming';
import type { SaveService } from '../SaveService';
import type { SimulationPort } from '../SimulationPort';

/** Debug panel actions. Model changes go through commands; loop controls act on the loop. */
export class DebugController {
  readonly #port: SimulationPort;
  readonly #loop: GameLoop;
  readonly #saves: SaveService | null;

  constructor(port: SimulationPort, loop: GameLoop, saves: SaveService | null = null) {
    this.#port = port;
    this.#loop = loop;
    this.#saves = saves;
  }

  /** Writes the game now (also while paused). */
  saveNow(): void {
    void this.#saves?.saveNow();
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

  /** World accelerator (M1-05): the garden's time runs faster; `null` back to the wall time. */
  setWorldScale(scale: number | null): void {
    this.#port.send({ type: 'DebugSetWorldScale', scale });
  }

  /** Biological accelerator; `null` returns to the phase's own tempo. */
  setBioScale(scale: number | null): void {
    this.#port.send({ type: 'DebugSetBioScale', scale });
  }

  setPhase(phase: GamePhase): void {
    this.#port.send({ type: 'DebugSetPhase', phase });
  }

  /** Drops a piece of food near the entrance (M1-06), to try the ants' work. */
  dropFood(kind: FoodKind): void {
    this.#port.send({ type: 'DebugDropFood', kind });
  }

  /** Puts `mg` of waste into the nest (M1-10), to try the cleaning. */
  addWaste(mg: number): void {
    this.#port.send({ type: 'DebugAddWaste', mg });
  }

  /** Holds the garden's weather (M1-09); `null` lets it go its own way again. */
  setWeather(kind: WeatherKind | null): void {
    this.#port.send({ type: 'DebugSetWeather', kind });
  }
}
