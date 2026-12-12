import type { RngStreams } from '../core/RngStreams';
import type { GameClock } from '../time/GameClock';
import type { TimeController } from '../time/TimeController';

/**
 * The mutable model, as systems and command handlers see it. It grows with the game
 * (colony, habitats, progress); the Simulation is the only thing that steps it.
 */
export interface SimState {
  readonly clock: GameClock;
  readonly time: TimeController;
  readonly rng: RngStreams;
}
