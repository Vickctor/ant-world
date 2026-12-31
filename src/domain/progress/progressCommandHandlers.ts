import type { CommandHandlers } from '../sim/CommandHandler';

/** The field journal's commands (M2-07); the animals watched (MV-06). */
export const PROGRESS_COMMAND_HANDLERS: Pick<
  CommandHandlers,
  'SeeStamps' | 'NoteSighting' | 'SeeSightings'
> = {
  SeeStamps: {
    validate(state) {
      return state.progress && state.progress.unseen > 0 ? null : 'no-change';
    },
    apply(state) {
      state.progress?.see();
    },
  },
  NoteSighting: {
    validate(state, { id }) {
      return state.sightings && !state.sightings.has(id) ? null : 'no-change';
    },
    apply(state, { id }) {
      state.sightings?.make(id, state.clock.worldMs);
    },
  },
  SeeSightings: {
    validate(state) {
      return state.sightings && state.sightings.unseen > 0 ? null : 'no-change';
    },
    apply(state) {
      state.sightings?.see();
    },
  },
};
