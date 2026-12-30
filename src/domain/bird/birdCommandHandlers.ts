import type { CommandHandlers } from '../sim/CommandHandler';
import type { BirdVisits } from './BirdVisits';

/** Debug (MV-01): a bird comes to the clearing now, a hungry one if asked (MV-02). It is no part of the model's state. */
export function birdCommandHandlers(
  visits: Pick<BirdVisits, 'near' | 'call'>,
): Pick<CommandHandlers, 'DebugCallBird'> {
  return {
    DebugCallBird: {
      validate: ({ clock }) => (clock.tick > 0 && !visits.near(clock.worldMs) ? null : 'no-change'),
      apply: ({ clock }, { hungry }) => void visits.call(clock.worldMs, hungry),
    },
  };
}

/** Where there is no clearing (the measurement scene): no birds. */
export const NO_BIRD_HANDLERS = birdCommandHandlers({ near: () => null, call: () => false });
