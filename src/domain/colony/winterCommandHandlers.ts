import type { CommandHandlers } from '../sim/CommandHandler';
import { isRationLevel } from './Rationing';

/**
 * The player's winter directives (M10-02, ADR-0133): the chamber the colony is to winter in,
 * and how sparingly it eats.
 */
export const WINTER_COMMAND_HANDLERS = {
  SetWinterChamber: {
    validate({ colony, zones }, { zone }) {
      if (!colony || !zones) return 'not-found';
      if (zone !== null) {
        const chamber = zones.list[zone];
        if (!chamber || chamber.purpose === 'treasury') return 'invalid-value';
      }
      return colony.winterChoice === zone ? 'no-change' : null;
    },
    apply({ colony }, { zone }) {
      if (colony) colony.winterChoice = zone;
    },
  },
  SetRation: {
    validate({ colony }, { level }) {
      if (!isRationLevel(level)) return 'invalid-value';
      if (!colony) return 'not-found';
      return colony.rationing.level === level ? 'no-change' : null;
    },
    apply({ colony }, { level }) {
      if (colony) colony.rationing.level = level;
    },
  },
} satisfies Pick<CommandHandlers, 'SetWinterChamber' | 'SetRation'>;
