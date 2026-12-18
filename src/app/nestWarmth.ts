import { COLD_BALANCE } from '@content/balance/cold';
import { MOISTURE_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import { ChamberWarmth } from '@domain/climate/ChamberWarmth';
import { WinterQuarters } from '@domain/climate/WinterQuarters';
import type { Colony } from '@domain/colony/Colony';
import { WeatherPace } from '@domain/labor/WeatherPace';
import { DEEP_CHAMBER_BELOW_C, deepChamberC } from '@domain/projects/upgradeEffects';
import type { SeasonClock } from '@domain/time/SeasonClock';
import type { Zone } from '@domain/world/Zone';

/** Where the nest's chambers lie, for their depth (M4-02): the slice's surface row. */
const WARMTH_LAYOUT = { topVoxel: NEST_SLICE.depthVoxels - 1, voxelMm: NEST_SLICE.voxelMm };

/**
 * The chambers' warmth, how the snow and the cold slow the ants (M4-02), and where the colony
 * winters (M4-02b); its deep chamber keeps the warmest one warmer in the cold (M5-04).
 */
export function nestWarmth(zones: readonly Zone[], season: SeasonClock, colony: Colony) {
  const deep = { belowC: DEEP_CHAMBER_BELOW_C, warmerC: () => deepChamberC(colony.projects) };
  const warmth = new ChamberWarmth(zones, WARMTH_LAYOUT, season, deep);
  const weather = new WeatherPace({ snow: MOISTURE_BALANCE.snow, warmth, cold: COLD_BALANCE });
  const scale = { voxelMm: NEST_SLICE.voxelMm, depthVoxels: NEST_SLICE.chamberDepthVoxels };
  const winter = new WinterQuarters(warmth, zones, scale, COLD_BALANCE.winter);
  return { warmth, weather, winter };
}
