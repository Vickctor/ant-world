import { upgradeCost } from '../projects/Upgrade';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { MissionBalance } from './Mission';
import { MISSION_STREAM, type MissionDealer } from './MissionDealer';

type MissionCommands = 'SwapMission' | 'SeeMissions' | 'SpendPoint';

/**
 * The missions page (MS-22a, ADR-0068): one swap a garden hour, reading the done ones, and an
 * upgrade point put into the upgrade under way. A point makes a share of it, food and work
 * alike; only of those made from the surplus, as the ones of soil are built by the ants' trips.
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
    SeeMissions: {
      validate: (state) => (state.missions && state.missions.unseen > 0 ? null : 'no-change'),
      apply: (state) => state.missions?.see(),
    },
    SpendPoint: {
      validate(state) {
        const building = state.colony?.projects.building ?? null;
        if (building === null || upgradeCost(building).by !== 'surplus') return 'not-found';
        return state.missions && state.missions.points > 0 ? null : 'no-change';
      },
      apply(state, _command, events) {
        const projects = state.colony?.projects;
        const building = projects?.building ?? null;
        if (!projects || !state.missions || building === null) return;
        state.missions.spend();
        if (projects.advance(balance.pointShare)) {
          events.emit({ type: 'UpgradeDone', upgrade: building });
        }
      },
    },
  };
}

/** Where there is no colony (the measurement scene): every mission command is refused. */
export const NO_MISSION_HANDLERS: Pick<CommandHandlers, MissionCommands> = {
  SwapMission: { validate: () => 'no-change', apply: () => {} },
  SeeMissions: { validate: () => 'no-change', apply: () => {} },
  SpendPoint: { validate: () => 'no-change', apply: () => {} },
};
