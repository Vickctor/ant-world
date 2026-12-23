import type { CommandHandlers } from '../sim/CommandHandler';
import { planStorm } from './StorySystem';

/** Debug (M5-03a): a cloudburst of `hours` comes with the next garden hour. */
export function storyCommandHandlers(
  hours: number,
  hourMs: number,
): Pick<CommandHandlers, 'DebugCallCloudburst'> {
  return {
    DebugCallCloudburst: {
      validate({ weather }) {
        if (!weather || weather.slot === null || !(weather.storm?.over ?? true)) return 'no-change';
        return null;
      },
      apply(state, _command, events) {
        const next = Math.floor(state.clock.worldMs / hourMs) + 1;
        planStorm(state, next, hours, false, hourMs, events);
      },
    },
  };
}

/** Where there is no garden (the measurement scene): no storm to call. */
export const NO_STORY_HANDLERS: Pick<CommandHandlers, 'DebugCallCloudburst'> = {
  DebugCallCloudburst: { validate: () => 'no-change', apply: () => {} },
};
