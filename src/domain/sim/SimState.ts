import type { Colony } from '../colony/Colony';
import type { RngStreams } from '../core/RngStreams';
import type { VoxelGrid } from '../soil/VoxelGrid';
import type { GameClock } from '../time/GameClock';
import type { TimeController } from '../time/TimeController';
import type { SurfaceFood } from '../world/SurfaceFood';
import type { GameConfig } from './GameConfig';

/**
 * The mutable model, as systems and command handlers see it. It grows with the game
 * (colony, habitats, progress); the Simulation is the only thing that steps it.
 * Everything in it goes into the save (`serialize`, `hydrate`).
 */
export interface SimState {
  readonly config: GameConfig;
  readonly clock: GameClock;
  readonly time: TimeController;
  readonly rng: RngStreams;
  /** The nest slice's soil, where there is one (the measurement scene; a Habitat from M1-01). */
  readonly nest: VoxelGrid | null;
  /** The player's colony: who its ants are (M1-02). Where they walk is not model state yet (ADR-0020). */
  readonly colony: Colony | null;
  /** The food lying in the garden (M1-05); null where there is no garden. */
  readonly food: SurfaceFood | null;
}
