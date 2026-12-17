import type { CommandHandlers } from '../sim/CommandHandler';

/**
 * The player closes the nest's entrance, or has it opened (MS-07, ADR-0073). Closing calls
 * everyone in first; a call to open while it is still being closed calls the closing off.
 */
export const SEAL_HANDLERS: Pick<CommandHandlers, 'SealEntrance'> = {
  SealEntrance: {
    validate({ temporary }, { sealed }) {
      if (typeof sealed !== 'boolean') return 'invalid-value';
      const phase = temporary?.seal.phase;
      if (!phase) return 'no-change';
      if (sealed) return phase === 'open' || phase === 'opening' ? null : 'no-change';
      return phase === 'closing' || phase === 'sealed' ? null : 'no-change';
    },
    apply({ temporary, clock }, { sealed }) {
      const seal = temporary?.seal;
      if (!seal) return;
      const now = clock.worldMs;
      if (sealed) seal.enter('closing', now);
      else seal.enter(seal.phase === 'closing' ? 'open' : 'opening', now);
    },
  },
};
