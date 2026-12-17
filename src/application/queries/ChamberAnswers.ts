import type { WeatherKind } from '@domain/climate/Weather';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { BroodChambers } from '@domain/colony/BroodChambers';
import type { Colony } from '@domain/colony/Colony';
import type { StoreRoom } from '@domain/colony/StoreRoom';
import { isSunZone, SUN_WARMER_C } from '@domain/nest/SunChamber';
import { keepsBrood, keepsStores, type Zone } from '@domain/world/Zone';
import type { ChamberInfo, ChamberState, ChambersInfo } from '../chamberInfo';

/** A chamber the colony only rests in: it has no zone. */
export type RestChamber = Pick<Zone, 'x' | 'y' | 'radiusX' | 'radiusY'>;

export interface ChamberParts {
  /** The nest's zones by id, the same array as chambers are dug. */
  readonly zones: readonly Zone[];
  readonly resting: readonly RestChamber[];
  readonly brood: BroodChambers;
  readonly store: StoreRoom;
  /** A chamber is filling up from this share of its room on. */
  readonly fillingFrom: number;
  /** The nest's size, for the depth of its chambers. */
  readonly topVoxel: number;
  readonly voxelMm: number;
  /** The chambers' temperature by the weather (°C), until the seasons come (M4). */
  readonly tempC: Readonly<Record<WeatherKind, number>>;
}

/** The nest's chambers, as the port answers them (M3-02c, ADR-0056). */
export class ChamberAnswers {
  readonly #parts: ChamberParts;

  constructor(parts: ChamberParts) {
    this.#parts = parts;
  }

  info(
    colony: Colony,
    weather: WeatherKind | null,
    zoneMoisture: (zone: number) => number | null,
  ): ChambersInfo {
    const { zones, resting, brood, store } = this.#parts;
    const tempC = weather ? this.#parts.tempC[weather] : null;
    const chambers = zones.map((zone) => this.#zone(zone, colony, zoneMoisture(zone.id), weather));
    resting.forEach((chamber, k) => {
      chambers.push(this.#chamber({ ...chamber, id: -1 - k }, 'rest', null, tempC));
    });
    const room = brood.capacity;
    return {
      chambers,
      young: colony.brood.total,
      youngRoom: Number.isFinite(room) ? room : 0,
      crowded: brood.layingFactor(colony.brood) < 1,
      full: {
        sugar: store.closed(colony.stores, 'sugar'),
        protein: store.closed(colony.stores, 'protein'),
      },
    };
  }

  #zone(
    zone: Zone,
    colony: Colony,
    moisture: number | null,
    weather: WeatherKind | null,
  ): ChamberInfo {
    const tempC = weather ? this.#parts.tempC[weather] : null;
    const base = this.#chamber(zone, zone.purpose, moisture, tempC);
    const queen = colony.queen?.chamber === zone.id;
    // The founding chamber (M3-04) holds both: it is as full as its fuller half.
    const young = keepsBrood(zone) ? this.#young(zone, colony) : null;
    const food = keepsStores(zone) ? this.#foods(zone, colony) : null;
    if (!young && !food) return { ...base, queen };
    const youngShare = young ? (young.egg + young.larva + young.pupa) / young.room : 0;
    const foodShare = food
      ? Math.max(food.sugar.mg / food.sugar.roomMg, food.protein.mg / food.protein.roomMg)
      : 0;
    const sunny = isSunZone(zone);
    const warmerC = sunny && weather ? SUN_WARMER_C[weather] : 0;
    const warm = tempC === null ? null : tempC + warmerC;
    const state = this.#state(Math.max(youngShare, foodShare));
    return { ...base, queen, young, food, sunny, tempC: warm, state };
  }

  #young(zone: Zone, colony: Colony) {
    return {
      egg: colony.brood.countIn(STAGE_EGG, zone.id),
      larva: colony.brood.countIn(STAGE_LARVA, zone.id),
      pupa: colony.brood.countIn(STAGE_PUPA, zone.id),
      room: this.#parts.brood.capacityOf(zone.id),
    };
  }

  #foods(zone: Zone, colony: Colony) {
    return {
      sugar: this.#food(zone, colony, 'sugar'),
      protein: this.#food(zone, colony, 'protein'),
    };
  }

  #food(zone: Zone, colony: Colony, resource: 'sugar' | 'protein') {
    const { store } = this.#parts;
    return {
      mg: store.lyingIn(colony.stores, zone, resource),
      roomMg: store.capacityOf(zone, resource),
    };
  }

  #chamber(
    place: RestChamber & { readonly id: number },
    use: ChamberInfo['use'],
    moisture: number | null,
    tempC: number | null,
  ): ChamberInfo {
    const { id, x, y, radiusX, radiusY } = place;
    const depthMm = (this.#parts.topVoxel - y) * this.#parts.voxelMm;
    const shape = { id, use, x, y, radiusX, radiusY, depthMm };
    return {
      ...shape,
      sunny: false,
      queen: false,
      young: null,
      food: null,
      moisture,
      tempC,
      state: 'ok',
    };
  }

  #state(share: number): ChamberState {
    // Nobody sets off for more from just below full on, so a full chamber seldom shows 100%.
    if (share >= FULL_FROM) return 'full';
    return share >= this.#parts.fillingFrom ? 'filling' : 'ok';
  }
}

const FULL_FROM = 0.95;
