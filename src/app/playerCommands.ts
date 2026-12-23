import { playerCommandHandlers } from '@domain/player/playerCommandHandlers';
import type { FeastSystem } from '@domain/story/FeastSystem';
import type { WebSystem } from '@domain/web/WebSystem';
import { webCommandHandlers } from '@domain/web/webCommandHandlers';
import type { SimulationInputs } from './assembleSimulation';
import { freeAntCommands } from './squadParts';
import { storyCommands } from './storyParts';

/** The player's orders to the ants, and the story's own commands (M5-03). */
export type PlayerCommands = ReturnType<typeof freeAntCommands> &
  ReturnType<typeof playerCommandHandlers> &
  ReturnType<typeof storyCommands> &
  ReturnType<typeof webCommandHandlers>;

export function playerCommands(
  { species, ground }: SimulationInputs['world'],
  { walk }: SimulationInputs['work'],
  feast: FeastSystem,
  web: WebSystem,
): PlayerCommands {
  const squads = freeAntCommands(species, ground);
  return {
    ...{ ...squads, ...playerCommandHandlers(walk) },
    ...{ ...storyCommands(feast), ...webCommandHandlers(web) },
  };
}
