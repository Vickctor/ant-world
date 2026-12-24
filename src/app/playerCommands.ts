import { growthCommandHandlers } from '@domain/growth/growthCommandHandlers';
import { playerCommandHandlers } from '@domain/player/playerCommandHandlers';
import type { FeastSystem } from '@domain/story/FeastSystem';
import type { WebSystem } from '@domain/web/WebSystem';
import { webCommandHandlers } from '@domain/web/webCommandHandlers';
import { WILD_COMMAND_HANDLERS } from '@domain/wilds/wildCommandHandlers';
import type { SimulationInputs } from './assembleSimulation';
import { growthLevels } from './growthLevels';
import { freeAntCommands } from './squadParts';
import { storyCommands } from './storyParts';

/** The player's orders to the ants, and the story's own commands (M5-03). */
export type PlayerCommands = ReturnType<typeof freeAntCommands> &
  ReturnType<typeof playerCommandHandlers> &
  ReturnType<typeof storyCommands> &
  ReturnType<typeof webCommandHandlers> &
  ReturnType<typeof growthCommandHandlers> &
  typeof WILD_COMMAND_HANDLERS;

export function playerCommands(
  world: SimulationInputs['world'],
  { walk }: SimulationInputs['work'],
  feast: FeastSystem,
  web: WebSystem,
): PlayerCommands {
  const squads = freeAntCommands(world.species, world.ground);
  return {
    ...{ ...squads, ...playerCommandHandlers(walk) },
    ...{ ...storyCommands(feast), ...webCommandHandlers(web) },
    ...{ ...WILD_COMMAND_HANDLERS, ...growthCommandHandlers(growthLevels(world)) },
  };
}
