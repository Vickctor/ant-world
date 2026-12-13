import type { CommandHandlers } from '../sim/CommandHandler';
import { isWeatherKind } from './Weather';

/**
 * Handlers of the weather's commands (M1-09). The debug panel holds the weather: the change
 * takes the whole current hour, so the food and the moisture work with it too.
 */
export const WEATHER_COMMAND_HANDLERS: Pick<CommandHandlers, 'DebugSetWeather'> = {
  DebugSetWeather: {
    validate(state, command) {
      if (command.kind !== null && !isWeatherKind(command.kind)) return 'invalid-value';
      const weather = state.weather;
      // Before the first step the garden's clock has not started.
      if (!weather || weather.slot === null) return 'no-change';
      return command.kind === weather.forced ? 'no-change' : null;
    },
    apply(state, command, events) {
      const weather = state.weather;
      if (!weather) return;
      const from = weather.kind;
      if (weather.force(command.kind, state.clock.worldMs)) {
        events.emit({ type: 'WeatherChanged', kind: weather.kind, from });
      }
    },
  },
};

/** Where there is no garden (the measurement scene): no weather to hold. */
export const NO_WEATHER_HANDLERS: Pick<CommandHandlers, 'DebugSetWeather'> = {
  DebugSetWeather: {
    validate: (_state, command) =>
      command.kind === null || isWeatherKind(command.kind) ? 'no-change' : 'invalid-value',
    apply: () => {},
  },
};
