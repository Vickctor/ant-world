import { UPGRADE_BALANCE } from '@content/balance/upgrades';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { WeatherKind } from '../climate/Weather';
import { depthToY } from '../soil/NestBlueprint';
import type { ChamberBox } from '../world/NestZones';
import type { Zone } from '../world/Zone';

const SUN = UPGRADE_BALANCE.upgrades.sunChamber;
/** How much warmer it is than the rest of the nest, by the weather (°C). */
export const SUN_WARMER_C: Readonly<Record<WeatherKind, number>> = SUN.warmerC;

/** The sun chamber's rectangle in the nest slice (M3-02b): under the garden's flat stone. */
export const SUN_BOX: ChamberBox = sunBox();

function sunBox(): ChamberBox {
  const { centre, radii } = NEST_SLICE.sunChamber;
  const y = depthToY(NEST_SLICE, centre[1]);
  return {
    x0: centre[0] - radii[0],
    y0: y - radii[1],
    x1: centre[0] + radii[0],
    y1: y + radii[1],
  };
}

/** Whether `box` is the sun chamber's: its dig mark. */
export function isSunBox(box: ChamberBox): boolean {
  return (
    box.x0 === SUN_BOX.x0 && box.y0 === SUN_BOX.y0 && box.x1 === SUN_BOX.x1 && box.y1 === SUN_BOX.y1
  );
}

/** Whether `zone` is the dug sun chamber. */
export function isSunZone(zone: Zone): boolean {
  return (
    zone.purpose === 'brood' &&
    zone.x - zone.radiusX === SUN_BOX.x0 &&
    zone.y - zone.radiusY === SUN_BOX.y0 &&
    zone.x + zone.radiusX === SUN_BOX.x1 &&
    zone.y + zone.radiusY === SUN_BOX.y1
  );
}

/** The id of the dug sun chamber among `zones`, or −1 while there is none. */
export function sunZoneOf(zones: readonly Zone[]): number {
  for (const zone of zones) if (isSunZone(zone)) return zone.id;
  return -1;
}

/**
 * The brood chamber under the flat stone (M3-02b, ADR-0057), for the rules: in sunny weather
 * the stone warms it above the rest of the nest, so the young in it grow faster, and the nurses
 * take the pupae there; in a heat wave they leave it. It follows the nest's zones, so it is
 * there as soon as it is dug.
 */
export class SunChamber {
  readonly #zones: readonly Zone[];
  #seen = 0;
  #zone = -1;

  /** `zones`: the nest's zones by id, the same array as chambers are dug. */
  constructor(zones: readonly Zone[]) {
    this.#zones = zones;
  }

  /** Its Zone.id, or −1 before it is dug. */
  get zone(): number {
    if (this.#seen !== this.#zones.length) {
      this.#seen = this.#zones.length;
      this.#zone = sunZoneOf(this.#zones);
    }
    return this.#zone;
  }

  /** How much warmer zone `zone` is than the rest of the nest in `weather` (°C). */
  warmerC(zone: number, weather: WeatherKind): number {
    return zone >= 0 && zone === this.zone ? SUN_WARMER_C[weather] : 0;
  }

  /** The zone the pupae belong in for its warmth now, or −1. */
  pupaeIn(weather: WeatherKind): number {
    return weather === SUN.leftIn ? -1 : this.zone;
  }
}
