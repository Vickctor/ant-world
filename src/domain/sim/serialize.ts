import type { VoxelGrid } from '../soil/VoxelGrid';
import type { SavedVoxelGrid, SaveGame } from './SaveGame';
import type { SimState } from './SimState';
import type { SystemScheduler } from './SystemScheduler';

/**
 * The model as a save, taken at a tick boundary. Everything is copied, so the game can step
 * on while the copy is being written.
 */
export function serialize(state: SimState, scheduler: SystemScheduler): SaveGame {
  const clock = state.clock.state();
  return {
    config: { ...state.config },
    time: {
      ...clock,
      phase: state.time.phase,
      bioScaleOverride: state.time.bioScaleOverride,
    },
    rng: state.rng.states(),
    systems: scheduler.timings(),
    world: { nest: state.nest ? saveGrid(state.nest) : null },
  };
}

function saveGrid(grid: VoxelGrid): SavedVoxelGrid {
  return {
    sx: grid.sx,
    sy: grid.sy,
    sz: grid.sz,
    voxelMm: grid.voxelMm,
    outside: grid.outsideMaterial,
    materials: grid.copyMaterials(),
  };
}
