import type { CommandHandlers } from '../sim/CommandHandler';
import { livable } from '../world/Zone';
import { isRationLevel } from './Rationing';

/**
 * The player's winter directives (M10-02, ADR-0133): the chamber the colony is to winter in,
 * and how sparingly it eats.
 */
type WinterCommands = 'SetWinterChamber' | 'SetRation' | 'SetQuarantine' | 'DebugAddMould';

export const WINTER_COMMAND_HANDLERS = {
  SetWinterChamber: {
    validate({ colony, zones }, { zone }) {
      if (!colony || !zones) return 'not-found';
      if (zone !== null) {
        const chamber = zones.list[zone];
        if (!chamber || !livable(chamber)) return 'invalid-value';
        // It is being emptied for something else (M8-23).
        if (chamber.turning) return 'emptying';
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
  SetQuarantine: {
    validate({ colony }, { on }) {
      if (typeof on !== 'boolean') return 'invalid-value';
      if (!colony) return 'not-found';
      return colony.quarantine === on ? 'no-change' : null;
    },
    apply({ colony }, { on }) {
      if (colony) colony.quarantine = on;
    },
  },
  DebugAddMould: {
    validate({ colony }, { mg }) {
      if (!Number.isFinite(mg) || mg <= 0) return 'invalid-value';
      return colony ? null : 'no-change';
    },
    apply({ colony }, { mg }) {
      colony?.waste.grow(mg);
    },
  },
} satisfies Pick<CommandHandlers, WinterCommands>;
