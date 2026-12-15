import type { AntActivities } from '../agents/AntActivity';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { observationMatches } from './Observation';
import { OBSERVATION_STREAM, type ObservationDealer } from './ObservationDealer';

type ObservationCommands = 'RecordObservation' | 'SwapObservation' | 'SeeObservations';

/**
 * The journal's observations (M2-07b, ADR-0042). A click on an ant records the open
 * observation it is doing now, as the model sees it at the tick's boundary; a click on any
 * other ant is refused quietly. One open observation a day may be swapped for another
 * possible one.
 */
export function observationCommandHandlers(
  dealer: ObservationDealer,
  activities: AntActivities | null,
): Pick<CommandHandlers, ObservationCommands> {
  /** The open place ant `antId` fulfils now, or −1. */
  const placeFor = (state: SimState, antId: number): number => {
    const log = state.observations;
    const activity = activities?.activityOf(antId) ?? null;
    if (!log || !activity) return -1;
    for (let slot = 0; slot < log.slots.length; slot++) {
      const id = log.slots[slot]?.id ?? null;
      const entry = id === null ? null : dealer.definition(id);
      if (entry && observationMatches(entry, activity)) return slot;
    }
    return -1;
  };
  return {
    RecordObservation: {
      validate(state, command) {
        if (!Number.isInteger(command.antId)) return 'invalid-value';
        return placeFor(state, command.antId) >= 0 ? null : 'no-change';
      },
      apply(state, command, events) {
        const slot = placeFor(state, command.antId);
        const now = state.clock.worldMs;
        state.observations?.make(slot, now, dealer.dayOf(now), events, command.antId);
      },
    },
    SwapObservation: {
      validate(state, command) {
        const log = state.observations;
        if (!log || !Number.isInteger(command.slot)) return 'invalid-value';
        if (log.slots[command.slot]?.id == null) return 'invalid-value';
        if (log.swapDay === dealer.dayOf(state.clock.worldMs)) return 'too-many';
        return dealer.hasReplacement(state, log) ? null : 'no-change';
      },
      apply(state, command) {
        const log = state.observations;
        if (!log) return;
        const id = dealer.replacement(state, log, state.rng.stream(OBSERVATION_STREAM));
        if (id !== null) log.swap(command.slot, id, dealer.dayOf(state.clock.worldMs));
      },
    },
    SeeObservations: {
      validate(state) {
        return state.observations && state.observations.unseen > 0 ? null : 'no-change';
      },
      apply(state) {
        state.observations?.see();
      },
    },
  };
}

/** Where there is no colony (the measurement scene): every observation command is refused. */
export const NO_OBSERVATION_HANDLERS: Pick<CommandHandlers, ObservationCommands> = {
  RecordObservation: { validate: () => 'no-change', apply: () => {} },
  SwapObservation: { validate: () => 'no-change', apply: () => {} },
  SeeObservations: { validate: () => 'no-change', apply: () => {} },
};
