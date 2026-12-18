import { SIGHT_BALANCE } from '@content/balance/sight';
import { MOISTURE_BALANCE } from '@content/balance/weather';
import { MoistureField } from '@domain/climate/MoistureField';
import type { Rng } from '@domain/core/Rng';
import { GardenSight } from '@domain/world/GardenSight';

/** What the saved grids that grow with the ground weigh, as JSON (bytes). */
export interface SaveGrids {
  readonly sightBytes: number;
  readonly moistureBytes: number;
}

/** A garden ms well into a long game: the walked times are written with all their digits. */
const LATE_MS = 1_800_000_000_000;

/**
 * The save's grids that grow with the ground (M7-01): what the colony walked (`GardenSight`)
 * and the surface moisture, for a ground of `2 × halfMm`, filled as a long game fills them.
 */
export function saveGridsFor(halfMm: number, rng: Rng): SaveGrids {
  const sight = new GardenSight(halfMm, SIGHT_BALANCE);
  sight.walkAll(LATE_MS);
  for (let k = 0; k < sight.side * sight.side; k++) {
    sight.passAway(k, 3_600_000, rng.float() * 7_200_000, LATE_MS + rng.float() * 1e9);
  }
  const side = Math.ceil((2 * halfMm) / MOISTURE_BALANCE.surface.cellMm);
  const moisture = new MoistureField(side, side, 0);
  for (let k = 0; k < moisture.values.length; k++) moisture.values[k] = rng.float();
  return {
    sightBytes: JSON.stringify(sight.data()).length,
    moistureBytes: JSON.stringify(moisture.save()).length,
  };
}
