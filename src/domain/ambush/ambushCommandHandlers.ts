import type { CommandHandlers } from '../sim/CommandHandler';
import type { AmbushSystem } from './AmbushSystem';

type AmbushCommands = Pick<CommandHandlers, 'DebugCallAmbush'>;

/** Debug (MV-04): one that lies in wait comes now. */
export function ambushCommandHandlers(system: Pick<AmbushSystem, 'call'>): AmbushCommands {
  return {
    DebugCallAmbush: {
      validate: ({ ambushes, clock }) => (ambushes && clock.tick > 0 ? null : 'no-change'),
      apply: (state, { kind }, events) => void system.call(kind, state, events),
    },
  };
}

/** Where there is no garden (the measurement scene): nobody lies in wait. */
export const NO_AMBUSH_HANDLERS = ambushCommandHandlers({ call: () => false });
