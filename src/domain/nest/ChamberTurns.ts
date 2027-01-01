import type { Colony } from '../colony/Colony';
import type { StoreRoom } from '../colony/StoreRoom';
import type { RejectionCode } from '../sim/Command';
import type { SimState } from '../sim/SimState';
import type { NestZones } from '../world/NestZones';
import {
  CHAMBER_PURPOSES,
  type ChamberPurpose,
  type ChamberShape,
  keepsBrood,
  type Zone,
} from '../world/Zone';
import { isLocked } from './chamberLock';
import { isSunZone } from './SunChamber';

/** What a chamber's new use is decided from. */
type TurnState = Pick<SimState, 'colony' | 'zones' | 'temporary'>;

/** The id of the starting nest's `k`th chamber without a purpose: it is no zone yet. */
export const hollowId = (k: number): number => -1 - k;

/** Whether a zone was dug in `hollow` since: it is a chamber like the others now. */
export function isTaken(hollow: ChamberShape, zones: readonly Zone[]): boolean {
  return zones.some(({ x, y }) => x === hollow.x && y === hollow.y);
}

/**
 * Giving a chamber another purpose (M8-23, ADR-0182): what is in it is carried out first, by
 * `StoreClearing` and the nurses, then `ChamberTurning` makes it what the player wants. The
 * starting nest's chambers without a purpose can be given one too, at once.
 *
 * Some stay what they are: the founding chamber, the sun chamber under its stone, a treasury.
 * So does the colony's last store or brood chamber, as it could not do without.
 */
export class ChamberTurns {
  readonly #room: StoreRoom;
  readonly #hollows: readonly ChamberShape[];
  readonly #maxZones: number;

  constructor(room: StoreRoom, hollows: readonly ChamberShape[], maxZones: number) {
    this.#room = room;
    this.#hollows = hollows;
    this.#maxZones = maxZones;
  }

  /** Whether chamber `id` is one that can be for something else at all. */
  canTurn(zones: readonly Zone[], id: number): boolean {
    if (id < 0) return this.#hollow(zones, id) !== null;
    const zone = zones[id];
    return zone !== undefined && !isFixed(zone);
  }

  /** Why chamber `id` cannot be made into one for `purpose`, or null when it can. */
  refusal(state: TurnState, id: number, purpose: ChamberPurpose): RejectionCode | null {
    const { colony, zones } = state;
    if (!CHAMBER_PURPOSES.includes(purpose)) return 'invalid-value';
    if (!colony || !zones || !this.canTurn(zones.list, id)) return 'not-found';
    if (isLocked(purpose, colony.projects)) return 'locked';
    if (id < 0) return zones.list.length >= this.#maxZones ? 'too-many' : null;
    const zone = zones.list[id];
    if (!zone || (zone.turning ?? zone.purpose) === purpose) return 'no-change';
    // Already on its way: another purpose, or its own again.
    if (zone.turning) return null;
    if (state.temporary?.rescue?.to === id) return 'rescuing';
    return this.#last(zone, zones.list) ? 'last-room' : null;
  }

  /** Chamber `id` is to be for `purpose`, once it is empty. */
  turn(colony: Colony, zones: NestZones, id: number, purpose: ChamberPurpose): void {
    const hollow = id < 0 ? this.#hollow(zones.list, id) : null;
    if (hollow) {
      const { x, y, radiusX: rx, radiusY: ry } = hollow;
      zones.addChamber(purpose, { x0: x - rx, y0: y - ry, x1: x + rx, y1: y + ry });
      return;
    }
    const zone = zones.list[id];
    if (!zone) return;
    const keeps = purpose === zone.purpose ? (zone.keeps ?? 'mixed') : 'none';
    const leaving =
      zone.purpose === 'store'
        ? this.#room.leavingFor(colony.stores, zone, keeps)
        : { sugar: 0, protein: 0 };
    zones.turn(id, purpose, leaving);
    // The young would stay where the colony was told to winter: it has to choose again.
    if (colony.winterChoice === id) colony.winterChoice = null;
  }

  #hollow(zones: readonly Zone[], id: number): ChamberShape | null {
    const hollow = this.#hollows[-1 - id];
    return hollow && !isTaken(hollow, zones) ? hollow : null;
  }

  /** Whether the colony has no other chamber for what `zone` keeps. */
  #last(zone: Zone, zones: readonly Zone[]): boolean {
    if (zone.purpose === 'store') {
      return this.#room.onlyOne(zone, 'sugar') || this.#room.onlyOne(zone, 'protein');
    }
    if (zone.purpose !== 'brood') return false;
    // The sun chamber is only for the pupae, and only in good weather.
    return !zones.some((one) => one.id !== zone.id && keepsBrood(one) && !isSunZone(one));
  }
}

function isFixed(zone: Zone): boolean {
  return zone.purpose === 'founding' || zone.purpose === 'treasury' || isSunZone(zone);
}
