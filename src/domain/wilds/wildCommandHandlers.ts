import type { CommandHandlers } from '../sim/CommandHandler';
import { WILD_IDS } from './Wilds';

/** Debug (M7-07): the passages of the special areas are known at once. */
export const WILD_COMMAND_HANDLERS: Pick<CommandHandlers, 'DebugFindWilds'> = {
  DebugFindWilds: {
    validate: ({ wilds, clock }) =>
      wilds && clock.tick > 0 && !WILD_IDS.every((id) => wilds.found(id)) ? null : 'no-change',
    apply({ wilds, clock }, _command, events) {
      for (const id of WILD_IDS) {
        if (!wilds || wilds.found(id)) continue;
        wilds.change(id, { foundAt: clock.worldMs });
        events.emit({ type: 'WildFound', place: id });
      }
    },
  },
};
