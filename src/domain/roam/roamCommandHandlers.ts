import type { CommandHandlers } from '../sim/CommandHandler';
import type { RoamVisits } from './RoamVisits';

/** Debug (MV-05): a hedgehog or a squirrel passes through now. No part of the model's state. */
export function roamCommandHandlers(
  visits: Pick<RoamVisits, 'at' | 'call'>,
): Pick<CommandHandlers, 'DebugCallRoamer'> {
  return {
    DebugCallRoamer: {
      validate: ({ clock }) => (clock.tick > 0 && !visits.at(clock.worldMs) ? null : 'no-change'),
      apply: ({ clock }, { kind }) => void visits.call(kind, clock.worldMs),
    },
  };
}

/** Where there is no clearing (the measurement scene): nobody passes. */
export const NO_ROAM_HANDLERS = roamCommandHandlers({ at: () => null, call: () => false });
