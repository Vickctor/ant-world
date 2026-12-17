import type { SpeciesProfile } from '../species/SpeciesProfile';
import { ALWAYS_SUMMER } from '../time/Season';
import type { ClimateNow } from './Rule';

/**
 * Chamber `zone`'s temperature (°C): the soil's at its depth (M4-02, ADR-0080); a summer
 * nest's by the weather where the rules know no chambers; the species' reference temperature
 * without a garden.
 */
export function chamberTemperature(
  climate: ClimateNow | null,
  zone: number,
  species: SpeciesProfile,
): number {
  if (!climate) return species.thermal.referenceC;
  return climate.zoneC?.[zone] ?? ALWAYS_SUMMER.soilAt(0, 0, climate.weather);
}
