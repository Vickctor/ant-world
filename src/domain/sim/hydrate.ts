import { RngStreams } from '../core/RngStreams';
import { SeededRng } from '../core/SeededRng';
import { VoxelGrid } from '../soil/VoxelGrid';
import { GameClock } from '../time/GameClock';
import { TimeController } from '../time/TimeController';
import type { SaveGame } from './SaveGame';
import type { SimState } from './SimState';
import type { SystemScheduler } from './SystemScheduler';

/**
 * Rebuilds the model from a validated save (`parseSaveGame`) and puts the scheduler's
 * last runs back. Stepping on from here gives the same states as a run that never stopped.
 */
export function hydrate(save: SaveGame, scheduler: SystemScheduler): SimState {
  const clock = new GameClock();
  clock.restore(save.time);

  const time = new TimeController(save.time.phase);
  time.setBioScaleOverride(save.time.bioScaleOverride);

  const rng = new RngStreams(new SeededRng(save.config.seed));
  rng.restore(save.rng);

  scheduler.restoreTimings(save.systems);

  const nest = save.world.nest;
  return {
    config: { ...save.config },
    clock,
    time,
    rng,
    // A copy: the same save may be hydrated twice (tests, a retry after a failed start).
    nest: nest ? new VoxelGrid(nest, nest.materials.slice(), nest.outside) : null,
  };
}
