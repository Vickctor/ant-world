import type { Colony } from '../colony/Colony';
import type { EventSink } from '../core/DomainEvent';
import { chamberMm3, serves, type Zone, type ZoneScale } from '../world/Zone';
import type { ChamberWarmth } from './ChamberWarmth';

/** When the colony winters, and how much room an ant takes (content/balance/cold.ts). */
export interface WinterBalance {
  /** The colony winters while its warmest chamber's season's soil is below this (°C). */
  readonly belowC: number;
  /** Chamber per grown ant (mm³): the nest's room rule (COLONY_ROOM.cavityMm3PerAnt). */
  readonly mm3PerAnt: number;
}

/**
 * The colony's winter quarters (M4-02b, ADR-0081): while the chamber the season keeps warmest
 * is colder than `belowC` for the season (about early November to early April), the colony
 * winters, in its wintering chamber if it dug one, else in that warmest one; the workers with
 * nothing to do gather there. A chamber too small for
 * them all spares less of the cold's savings: the share of the colony it has room for. The
 * season's soil goes once down and once up in a year, so winter begins and ends once; the
 * first look after loading tells nothing, only the changes after it.
 */
export class WinterQuarters {
  readonly #warmth: ChamberWarmth;
  readonly #zones: readonly Zone[];
  readonly #scale: ZoneScale;
  readonly #balance: WinterBalance;
  #known = false;
  #zone = -1;

  /** `zones`: the nest's zones by id, the same array as chambers are dug. */
  constructor(warmth: ChamberWarmth, zones: readonly Zone[], scale: ZoneScale, b: WinterBalance) {
    if (!(b.mm3PerAnt > 0)) throw new RangeError(`Bad room per ant ${b.mm3PerAnt}`);
    this.#warmth = warmth;
    this.#zones = zones;
    this.#scale = scale;
    this.#balance = b;
  }

  /**
   * Sets the colony's winter chamber and its room from the warmth as last read, and tells when
   * the winter begins or ends, or the colony moves to another chamber.
   */
  update(colony: Colony, events: EventSink): void {
    const warmth = this.#warmth;
    const wintering = warmth.winterC < this.#balance.belowC;
    // The player's pick (M10-02), else the chamber the season keeps warmest.
    const picked = colony.winterChoice !== null && this.#zones[colony.winterChoice] !== undefined;
    const zone = !wintering ? -1 : picked ? (colony.winterChoice ?? -1) : warmth.winterZone;
    const chamber = zone < 0 ? undefined : this.#zones[zone];
    colony.winterZone = chamber ? zone : -1;
    colony.winterRoom = chamber ? this.roomOf(chamber) : 0;
    const home = chamber && (picked || serves(chamber, 'wintering'));
    colony.winterHome = home ? zone : -1;
    const was = this.#zone;
    this.#zone = colony.winterZone;
    if (!this.#known) {
      this.#known = true;
      return;
    }
    if (was === this.#zone) return;
    if (this.#zone < 0) events.emit({ type: 'WinterEnded' });
    else events.emit({ type: 'WinterBegan', zone: this.#zone, moved: was >= 0 });
  }

  /** How many grown ants `zone` has room for. */
  roomOf(zone: Zone): number {
    return Math.floor(chamberMm3(zone, this.#scale) / this.#balance.mm3PerAnt);
  }

  /**
   * What the colony burns, `appetite` being its warmest chamber's: in winter, the cold spares
   * only the share of the colony its chamber has room for.
   */
  appetite(colony: Colony, appetite: number): number {
    if (colony.winterZone < 0) return appetite;
    const grown = colony.workers;
    const spare = grown > colony.winterRoom ? colony.winterRoom / grown : 1;
    return 1 - (1 - appetite) * spare;
  }
}
