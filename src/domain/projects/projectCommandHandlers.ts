import { CHAIN_BOOK } from '@content/missions/chainBook';
import { chainUnlocks } from '../missions/Chain';
import type { RejectionCode } from '../sim/Command';
import type { CommandHandlers } from '../sim/CommandHandler';
import type { SimState } from '../sim/SimState';
import { Passages } from '../wilds/passages';
import { isUpgradeId, levelCost, openLevels, type UpgradeId } from './Upgrade';
import { type GateFacts, unlocked } from './upgradeGates';

/** What the tree's gates read now (M5-04). */
export function gateFacts(state: SimState): GateFacts {
  return {
    stamps: state.progress,
    rainSealed: state.temporary?.seal.rainSealed ?? false,
    workers: state.colony?.population.countBy('worker') ?? 0,
    season: state.season?.seasonAt(state.clock.worldMs) ?? null,
    passages: new Passages(state.wilds, state.trails),
    granted: { has: (id) => chainUnlocks(CHAIN_BOOK, state.missions?.chain ?? [], id) },
  };
}

/** Why the next level of `id` may not be begun now, or null. */
function refusal(state: SimState, id: UpgradeId): RejectionCode | null {
  const projects = state.colony?.projects;
  if (!projects) return 'not-found';
  if (projects.building === id) return 'no-change';
  if (projects.level(id) >= openLevels(id)) return 'no-change';
  if (projects.building !== null) return 'busy';
  if (!unlocked(id, projects, gateFacts(state))) return 'locked';
  const { points, rare } = levelCost(id, projects.level(id) + 1);
  if ((state.missions?.points ?? 0) < points) return 'too-few-points';
  return state.colony?.treasury.holds(rare) ? null : 'too-few-materials';
}

/**
 * The player begins an upgrade's next level (M2-08, ADR-0049; the tree M5-04, ADR-0094): once
 * the tree opens it, while no other is under way, for its upgrade points; a third level also for
 * rare materials from the treasury (M5-05b). The colony then makes it from its surplus, or of
 * soil.
 */
export const PROJECT_COMMAND_HANDLERS = {
  StartProject: {
    validate(state, command) {
      if (!isUpgradeId(command.upgrade)) return 'invalid-value';
      return refusal(state, command.upgrade);
    },
    apply(state, command, events) {
      const { colony } = state;
      if (!colony) return;
      const { projects, treasury } = colony;
      const { points, rare } = levelCost(command.upgrade, projects.level(command.upgrade) + 1);
      state.missions?.spend(points);
      treasury.spend(rare);
      projects.start(command.upgrade);
      events.emit({ type: 'UpgradeStarted', upgrade: command.upgrade });
    },
  },
} satisfies Pick<CommandHandlers, 'StartProject'>;
