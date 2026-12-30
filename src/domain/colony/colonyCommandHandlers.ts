import { DIFFICULTIES } from '@content/balance/difficulty';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { MS_PER_DAY } from '../core/units';
import { PROJECT_COMMAND_HANDLERS } from '../projects/projectCommandHandlers';
import type { CommandHandlers } from '../sim/CommandHandler';
import { antId, isAntName } from './Ant';
import { BROOD_STAGES, type BroodStage, NO_SITE, STAGE_EGG } from './Brood';
import { FAVOURITE_COMMAND_HANDLERS } from './favouriteCommandHandlers';
import { REARING_COMMAND_HANDLERS } from './rearingCommandHandlers';
import { RESOURCES } from './Stores';
import { loseQueen } from './succession';

/** Most young the debug panel adds at once. */
const MAX_DEBUG_BROOD = 100;
/** Most days the debug panel wears an ant at once. */
const MAX_DEBUG_AGE_DAYS = 10_000;

/**
 * Handlers of the colony's commands: renaming an ant and getting to know one (M2-03), and the
 * debug panel's waste (M1-10), brood (M2-01), empty stores and ageing (M2-03).
 */
export const COLONY_COMMAND_HANDLERS = {
  ...FAVOURITE_COMMAND_HANDLERS,
  ...REARING_COMMAND_HANDLERS,
  // The upgrades are the colony's too (M2-08).
  ...PROJECT_COMMAND_HANDLERS,
  DebugAgeAnt: {
    validate(state, command) {
      const { days } = command;
      if (!Number.isFinite(days) || days <= 0 || days > MAX_DEBUG_AGE_DAYS) return 'invalid-value';
      return state.colony?.population.byId(antId(command.antId)) ? null : 'not-found';
    },
    apply(state, command) {
      const ant = state.colony?.population.byId(antId(command.antId));
      if (ant) ant.life.outsideMs += command.days * MS_PER_DAY;
    },
  },
  DebugLoseQueen: {
    validate(state) {
      return state.colony?.queen ? null : 'no-change';
    },
    apply(state, _command, events) {
      const { colony, config } = state;
      if (!colony) return;
      const death = { cause: 'hunger' as const, bioMs: state.clock.bioMs, massMg: 0 };
      const { queenSucceeds } = DIFFICULTIES[config.difficulty];
      loseQueen(colony, queenSucceeds, MORTALITY_BALANCE.succession, death, events);
    },
  },
  DebugEmptyStores: {
    validate(state) {
      const stores = state.colony?.stores;
      if (!stores) return 'no-change';
      return RESOURCES.some((resource) => stores.amount(resource) > 0) ? null : 'no-change';
    },
    apply(state) {
      const stores = state.colony?.stores;
      if (!stores) return;
      for (const resource of RESOURCES) stores.withdraw(resource, stores.amount(resource));
    },
  },
  MeetAnt: {
    validate(state, command) {
      const ant = state.colony?.population.byId(antId(command.antId));
      if (!ant) return 'not-found';
      return ant.familiar ? 'no-change' : null;
    },
    apply(state, command) {
      state.colony?.population.byId(antId(command.antId))?.meet();
    },
  },
  DebugAddBrood: {
    validate(state, command) {
      const stage = BROOD_STAGES.indexOf(command.stage as BroodStage);
      const { count } = command;
      if (stage < 0 || !Number.isInteger(count) || count < 1 || count > MAX_DEBUG_BROOD) {
        return 'invalid-value';
      }
      const brood = state.colony?.brood;
      if (!brood) return 'no-change';
      return brood.size < brood.capacity ? null : 'no-change';
    },
    apply(state, command) {
      const colony = state.colony;
      // On the eggs' pile (M2-02): the nurses carry them on to their stage's chamber. The queen
      // may be out for a walk (M8-21).
      const pile = colony?.brood.siteOf(STAGE_EGG) ?? NO_SITE;
      colony?.brood.add(
        BROOD_STAGES.indexOf(command.stage),
        command.count,
        state.clock.bioMs,
        pile === NO_SITE ? (colony.queen?.chamber ?? 0) : pile,
      );
    },
  },
  DebugAddWaste: {
    validate(state, command) {
      if (!Number.isFinite(command.mg) || command.mg <= 0) return 'invalid-value';
      return state.colony ? null : 'no-change';
    },
    apply(state, command) {
      state.colony?.waste.add(command.mg);
    },
  },
  RenameAnt: {
    validate(state, command) {
      const ant = state.colony?.population.byId(antId(command.antId));
      if (!ant) return 'not-found';
      if (typeof command.name !== 'string' || !isAntName(command.name)) return 'invalid-value';
      return command.name === ant.name ? 'no-change' : null;
    },
    apply(state, command) {
      state.colony?.population.byId(antId(command.antId))?.rename(command.name);
    },
  },
} satisfies Pick<
  CommandHandlers,
  | 'RenameAnt'
  | 'MeetAnt'
  | 'SetFavourite'
  | 'SetLayingPace'
  | 'SetSoldierRearing'
  | 'SetQueenFirst'
  | 'SetQueenEscort'
  | 'DebugAddWaste'
  | 'DebugLoseQueen'
  | 'DebugAddBrood'
  | 'DebugEmptyStores'
  | 'DebugAgeAnt'
>;
