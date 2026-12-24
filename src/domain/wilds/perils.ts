import type { Weather } from '../climate/Weather';
import { MS_PER_HOUR } from '../core/units';
import type { AirOf, SeasonOf } from '../time/Season';
import type { WildPerilKind, WildPerilRules } from './WildBalance';

/** The moment an area's peril is asked about. */
export interface WildMoment {
  readonly worldMs: number;
  /** The clock's minute of the day. */
  readonly minute: number;
  readonly climate: SeasonOf & AirOf;
  readonly weather: Pick<Weather, 'kind' | 'kindIn'> | null;
}

/** Whether a peril of `kind` is about at that moment (M7-07, M7-08). */
export function perilous(kind: WildPerilKind, at: WildMoment, rules: WildPerilRules): boolean {
  const { worldMs, minute, climate, weather } = at;
  switch (kind) {
    // It sleeps the winter through under the bark.
    case 'centipede':
      return climate.seasonAt(worldMs) !== 'winter';
    // Bare sand at midday, once the air itself is warm.
    case 'heat':
      return (
        minute >= rules.heat.fromMin &&
        minute < rules.heat.toMin &&
        climate.airAt(worldMs, weather?.kind ?? 'clear') >= rules.heat.airC
      );
    // The rain runs together in the hollow, and stands there a while.
    case 'flood':
      return weather !== null && rainedWithin(rules.flood.hours, worldMs, weather);
  }
}

function rainedWithin(hours: number, worldMs: number, weather: Pick<Weather, 'kind' | 'kindIn'>) {
  if (weather.kind === 'rain') return true;
  const slot = Math.floor(worldMs / MS_PER_HOUR);
  for (let k = 0; k <= hours; k++) if (weather.kindIn(slot - k) === 'rain') return true;
  return false;
}
