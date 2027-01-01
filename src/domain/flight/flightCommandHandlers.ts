import type { CommandHandlers } from '../sim/CommandHandler';
import type { FlightBalance } from './FlightBalance';
import type { FlightSky } from './flightDay';
import type { SwarmSystem } from './SwarmSystem';

type FlightCommands = Pick<
  CommandHandlers,
  'SetAlateRearing' | 'StartFlight' | 'SeeFlight' | 'DebugRaiseAlates'
>;

/** The player's say in the nuptial flight (M6, ADR-0188): whether to raise for it, and when. */
export function flightCommandHandlers(
  swarm: Pick<SwarmSystem, 'begin'>,
  sky: Pick<FlightSky, 'dayNow'>,
  { brood }: Pick<FlightBalance, 'brood'>,
): FlightCommands {
  return {
    SetAlateRearing: {
      validate({ flight }, { on }) {
        if (typeof on !== 'boolean') return 'invalid-value';
        if (!flight) return 'not-found';
        return flight.wanted === on ? 'no-change' : null;
      },
      apply({ flight }, { on }) {
        if (flight) flight.wanted = on;
      },
    },
    StartFlight: {
      validate(state) {
        if (!state.flight?.ready) return 'not-found';
        return sky.dayNow(state).stop === null ? null : 'locked';
      },
      apply: (state, _command, events) => swarm.begin(state, events),
    },
    SeeFlight: {
      validate: ({ flight }) => (flight?.unseen ? null : 'no-change'),
      apply: ({ flight }) => void flight?.see(),
    },
    DebugRaiseAlates: {
      validate: ({ flight }) => (flight && !flight.swarm ? null : 'no-change'),
      // First the young, then, asked again, those with wings.
      apply({ flight }, _command, events) {
        if (!flight) return;
        const queens = Math.round(brood.least * brood.queens * 3);
        const males = brood.least * 3 - queens;
        const grown = flight.alates ? 1 : 0.7;
        flight.alates = { queens, males, grown };
        if (grown === 1) events.emit({ type: 'AlatesGrown', queens, males, inWindow: true });
      },
    },
  };
}

const NONE = { validate: () => 'no-change' as const, apply: () => {} };

/** Where there is no colony to raise any (the measurement scene). */
export const NO_FLIGHT_HANDLERS: FlightCommands = {
  ...{ SetAlateRearing: NONE, StartFlight: NONE },
  ...{ SeeFlight: NONE, DebugRaiseAlates: NONE },
};
