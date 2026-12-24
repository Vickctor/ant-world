import { MS_PER_HOUR } from '../core/units';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { StoryParts } from './StorySystem';
import { beginSpell, planStorm } from './StorySystem';
import { SPELL_KINDS } from './WinterSpell';

type StoryCommands = Pick<
  CommandHandlers,
  'DebugCallCloudburst' | 'DebugCallFeast' | 'DebugWinterSpell'
>;

/**
 * Debug (M5-03a): a cloudburst of `hours` comes with the next garden hour, or the season's feast
 * falls now (M5-03b).
 */
export function storyCommandHandlers(
  hours: number,
  hourMs: number,
  feast: StoryParts['feast'],
  spellMs: number,
): StoryCommands {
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
    DebugCallFeast: {
      // Before the first step the garden's clock has not started.
      validate: ({ story, clock }) => (story && clock.tick > 0 ? null : 'no-change'),
      apply(state, _command, events) {
        feast.fall(state, Math.floor(state.clock.worldMs / MS_PER_HOUR), events);
      },
    },
    DebugWinterSpell: {
      validate({ story, clock }, { kind }) {
        if (!SPELL_KINDS.includes(kind)) return 'invalid-value';
        return story && clock.tick > 0 ? null : 'no-change';
      },
      apply(state, { kind }, events) {
        beginSpell(state, kind, spellMs, events);
      },
    },
  };
}

/** Where there is no garden (the measurement scene): nothing to call. */
export const NO_STORY_HANDLERS: StoryCommands = {
  DebugCallCloudburst: { validate: () => 'no-change', apply: () => {} },
  DebugCallFeast: { validate: () => 'no-change', apply: () => {} },
  DebugWinterSpell: { validate: () => 'no-change', apply: () => {} },
};
