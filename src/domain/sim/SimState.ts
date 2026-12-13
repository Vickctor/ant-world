import type { RngStreams } from '../core/RngStreams';
import type { VoxelGrid } from '../soil/VoxelGrid';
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
  /** The nest slice's soil, where there is one (the measurement scene; a Habitat from M1-01). */
  readonly nest: VoxelGrid | null;
}
