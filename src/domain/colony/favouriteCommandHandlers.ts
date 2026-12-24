import { JOURNAL_BALANCE } from '@content/balance/journal';
import type { CommandHandlers } from '../sim/CommandHandler';
import { antId } from './Ant';
import type { Colony } from './Colony';

/** How many living favourites the colony has. */
export function favouriteCount(colony: Colony): number {
  let n = 0;
  for (const ant of colony.population.agents) if (ant.favourite) n++;
  return n;
}

/**
 * The player's favourites (M2-07d, ADR-0044): a star on an ant, five at most. It changes
 * nothing in how the colony lives: only how the ant is remembered and told.
 */
export const FAVOURITE_COMMAND_HANDLERS = {
  SetFavourite: {
    validate(state, command) {
      const colony = state.colony;
      const ant = colony?.population.byId(antId(command.antId));
      if (!colony || !ant) return 'not-found';
      if (typeof command.on !== 'boolean') return 'invalid-value';
      if (ant.favourite === command.on) return 'no-change';
      return command.on && favouriteCount(colony) >= JOURNAL_BALANCE.favourites ? 'too-many' : null;
    },
    apply(state, command) {
      const ant = state.colony?.population.byId(antId(command.antId));
      if (!ant) return;
      ant.star(command.on);
      // Only a favourite leads a squad (M10-04).
      const { squads } = state;
      if (command.on || !squads) return;
      for (const squad of squads.list) {
        if (squad.leader === ant.id) squads.head(squad, null);
      }
    },
  },
} satisfies Pick<CommandHandlers, 'SetFavourite'>;
