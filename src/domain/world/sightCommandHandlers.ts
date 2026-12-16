import type { CommandHandlers } from '../sim/CommandHandler';

/** Debug (MS-04): the whole garden as if an ant had just seen everything in it. */
export const SIGHT_COMMAND_HANDLERS: Pick<CommandHandlers, 'DebugSeeGarden'> = {
  DebugSeeGarden: {
    validate: ({ sight, clock }) => (sight && clock.tick > 0 ? null : 'no-change'),
    apply({ sight, clock, food, prey }) {
      if (!sight) return;
      const now = clock.worldMs;
      sight.walkAll(now);
      for (const { id } of food?.items ?? []) sight.seeFood(id);
      for (const { id } of prey?.items ?? []) sight.seePrey(id, now);
    },
  },
};
