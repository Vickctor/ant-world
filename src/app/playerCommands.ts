import { playerCommandHandlers } from '@domain/player/playerCommandHandlers';
import type { FeastSystem } from '@domain/story/FeastSystem';
import type { SimulationInputs } from './assembleSimulation';
import { freeAntCommands } from './squadParts';
import { storyCommands } from './storyParts';

/** The player's orders to the ants, and the story's own commands (M5-03). */
export type PlayerCommands = ReturnType<typeof freeAntCommands> &
  ReturnType<typeof playerCommandHandlers> &
  ReturnType<typeof storyCommands>;

export function playerCommands(
  { species, ground }: SimulationInputs['world'],
  { walk }: SimulationInputs['work'],
  feast: FeastSystem,
): PlayerCommands {
  const squads = freeAntCommands(species, ground);
  return { ...squads, ...playerCommandHandlers(walk), ...storyCommands(feast) };
}
