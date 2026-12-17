import type { CommandHandlers } from '../sim/CommandHandler';
import type { RescueDepth } from './RescueDepth';
import { beginRescue, endRescue } from './rescue';

/**
 * The player has the young carried down to safety, or back (MS-07b), and switches the
 * self-closing entrance on or off once it is built.
 */
export function rescueCommandHandlers(
  depth: RescueDepth,
): Pick<CommandHandlers, 'RescueBrood' | 'SetAutoSeal'> {
  return {
    RescueBrood: {
      validate({ temporary, zones }, { on }) {
        if (typeof on !== 'boolean') return 'invalid-value';
        if (!temporary) return 'no-change';
        if (!on) return temporary.rescue ? null : 'no-change';
        if (temporary.rescue) return 'no-change';
        return zones && zones.list.length > 0 ? null : 'not-found';
      },
      apply(state, { on }, events) {
        if (on) beginRescue(state, depth, false, events);
        else endRescue(state, events);
      },
    },
    SetAutoSeal: {
      validate({ temporary, colony }, { on }) {
        if (typeof on !== 'boolean') return 'invalid-value';
        if (!temporary || !colony) return 'no-change';
        if (!colony.projects.done('autoSeal')) return 'locked';
        return temporary.seal.autoOff === on ? null : 'no-change';
      },
      apply({ temporary }, { on }) {
        const seal = temporary?.seal;
        if (!seal) return;
        seal.autoOff = !on;
        seal.heldOff = false;
        // Switched off, what the colony closed is the player's to open.
        if (!on) seal.handOver();
      },
    },
  };
}
