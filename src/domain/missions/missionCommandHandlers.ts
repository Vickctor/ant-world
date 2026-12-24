import type { CommandHandlers } from '../sim/CommandHandler';
import type { MissionBalance } from './Mission';
import { MISSION_STREAM, type MissionDealer } from './MissionDealer';

type MissionCommands = 'SwapMission' | 'SeeMissions' | 'SeeYear' | 'DebugAddPoints';

/** The most points the debug panel may give at once. */
const MAX_DEBUG_POINTS = 100;

/**
 * The missions page (MS-22a, ADR-0068): one swap a garden hour, and reading the done ones. The
 * upgrade points the missions give are the upgrades' price (M5-04, `StartProject`).
 */
export function missionCommandHandlers(
  dealer: MissionDealer,
  balance: MissionBalance,
): Pick<CommandHandlers, MissionCommands> {
  return {
    SwapMission: {
      validate(state, { slot }) {
        const log = state.missions;
        if (!log || !Number.isInteger(slot) || log.slots[slot]?.id == null) return 'invalid-value';
        const { swappedAt } = log;
        if (swappedAt !== null && state.clock.worldMs < swappedAt + balance.swapMs) {
          return 'too-many';
        }
        return dealer.canSwap(state, log, slot) ? null : 'no-change';
      },
      apply(state, { slot }) {
        const log = state.missions;
        if (!log) return;
        const id = dealer.draw(state, log, slot, state.rng.stream(MISSION_STREAM));
        if (id !== null) log.swap(slot, id, state.clock.worldMs);
      },
    },
    SeeYear: {
      validate: ({ year }) => (year && year.unseen > 0 ? null : 'no-change'),
      apply(state) {
        state.year?.see();
      },
    },
    SeeMissions: {
      validate({ missions }) {
        const unseen = missions ? missions.unseen + missions.chainUnseen : 0;
        return unseen > 0 ? null : 'no-change';
      },
      apply: (state) => state.missions?.see(),
    },
    DebugAddPoints: {
      validate(state, { points }) {
        if (!Number.isInteger(points) || points < 1 || points > MAX_DEBUG_POINTS) {
          return 'invalid-value';
        }
        return state.missions ? null : 'not-found';
      },
      apply: (state, { points }) => state.missions?.earn(points),
    },
  };
}

/** Where there is no colony (the measurement scene): every mission command is refused. */
export const NO_MISSION_HANDLERS: Pick<CommandHandlers, MissionCommands> = {
  SwapMission: { validate: () => 'no-change', apply: () => {} },
  SeeMissions: { validate: () => 'no-change', apply: () => {} },
  SeeYear: { validate: () => 'no-change', apply: () => {} },
  DebugAddPoints: { validate: () => 'not-found', apply: () => {} },
};
