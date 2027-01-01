import type { Brood } from '../colony/Brood';
import type { NestZones } from '../world/NestZones';
import type { Zone } from '../world/Zone';
import type { Rule, RuleContext } from './Rule';

/**
 * A chamber that is being made into something else (M8-23, ADR-0182) becomes that once it is
 * empty: the food carried to the others (`StoreClearing`), and the young by the nurses
 * (`BroodChambers`), unless it is to be theirs. A choice, not a rate: the same in any step size.
 */
export class ChamberTurning implements Rule {
  readonly id = 'chamberTurning';
  readonly #zones: NestZones;

  constructor(zones: NestZones) {
    this.#zones = zones;
  }

  apply({ colony, events }: RuleContext): void {
    if (this.#zones.turning === 0) return;
    for (const zone of this.#zones.list) {
      const { id, turning, x, y } = zone;
      if (!turning || !isEmptied(zone, colony.brood)) continue;
      this.#zones.finishTurn(id);
      events.emit({ type: 'ChamberTurned', zone: id, purpose: turning, x, y });
    }
  }
}

function isEmptied({ id, turning, leaving }: Zone, brood: Brood): boolean {
  if (leaving) return false;
  return turning === 'brood' || youngIn(brood, id) === 0;
}

/** How many young lie in chamber `zone`. */
export function youngIn(brood: Brood, zone: number): number {
  let n = 0;
  for (let k = 0; k < brood.size; k++) if (brood.zoneAt(k) === zone) n += brood.countAt(k);
  return n;
}
