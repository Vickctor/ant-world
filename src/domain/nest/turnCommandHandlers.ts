import type { CommandHandlers } from '../sim/CommandHandler';
import type { ChamberTurns } from './ChamberTurns';

/** Giving a chamber another purpose (M8-23, ADR-0182). */
export function turnCommandHandlers(turns: ChamberTurns): Pick<CommandHandlers, 'TurnChamber'> {
  return {
    TurnChamber: {
      validate: (state, { zone, purpose }) => turns.refusal(state, zone, purpose),
      apply({ colony, zones }, { zone, purpose }) {
        if (colony && zones) turns.turn(colony, zones, zone, purpose);
      },
    },
  };
}
