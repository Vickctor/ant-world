import type { CommandHandlers } from '../sim/CommandHandler';
import type { LadybirdSystem } from './LadybirdSystem';

type LadybirdCommands = Pick<CommandHandlers, 'DebugCallLadybird'>;

/** Debug (MV-04): a ladybird flies to the aphids now. */
export function ladybirdCommandHandlers(system: Pick<LadybirdSystem, 'call'>): LadybirdCommands {
  return {
    DebugCallLadybird: {
      validate: ({ ladybirds, clock }) =>
        ladybirds && !ladybirds.guest && clock.tick > 0 ? null : 'no-change',
      apply(state, _command, events) {
        if (state.ladybirds) system.call(state, state.ladybirds, events);
      },
    },
  };
}

/** Where there is no garden (the measurement scene): no ladybirds. */
export const NO_LADYBIRD_HANDLERS = ladybirdCommandHandlers({ call: () => false });
