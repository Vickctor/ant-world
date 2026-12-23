import type { CommandHandlers } from '../sim/CommandHandler';
import type { WebSystem } from './WebSystem';

type WebCommands = Pick<CommandHandlers, 'DebugSpinWeb'>;

/** Debug (M7-06): the web spider spins its web now. */
export function webCommandHandlers(system: Pick<WebSystem, 'spin'>): WebCommands {
  return {
    DebugSpinWeb: {
      validate: ({ webs, clock }) => (webs && !webs.web && clock.tick > 0 ? null : 'no-change'),
      apply(state, _command, events) {
        if (state.webs) system.spin(state, state.webs, events);
      },
    },
  };
}

/** Where there is no garden (the measurement scene): no web. */
export const NO_WEB_HANDLERS: WebCommands = {
  DebugSpinWeb: { validate: () => 'no-change', apply: () => {} },
};
