import type { WeatherKind } from '../climate/Weather';
import type { SpeciesProfile } from '../species/SpeciesProfile';
import type { ClimateNow } from './Rule';

/**
 * The brood chamber's temperature (°C, M2-01): by the weather until the soil's own temperature
 * comes with the seasons (M4); the species' reference temperature without a garden.
 */
export function nestTemperature(
  climate: ClimateNow | null,
  byWeather: Readonly<Record<WeatherKind, number>>,
  species: SpeciesProfile,
): number {
  return climate ? byWeather[climate.weather] : species.thermal.referenceC;
}
