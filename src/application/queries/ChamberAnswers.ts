import type { WeatherKind } from '@domain/climate/Weather';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { BroodChambers } from '@domain/colony/BroodChambers';
import type { Colony } from '@domain/colony/Colony';
import type { StoreRoom } from '@domain/colony/StoreRoom';
import { isSunZone, SUN_WARMER_C } from '@domain/nest/SunChamber';
import { type MouldBalance, mouldyWasteFrom } from '@domain/rules/Mould';
import type { SugarPlenty } from '@domain/rules/SugarPlenty';
import type { SoilOf } from '@domain/time/Season';
import { isWhole, keepsBrood, keepsStores, type StoredFood, type Zone } from '@domain/world/Zone';
import type {
  ChamberFood,
  ChamberInfo,
  ChamberState,
  ChambersInfo,
  MouldInfo,
  StorePlan,
  TreasuryInfo,
} from '../chamberInfo';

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
  /** The soil's temperature at a chamber's depth (M4-02), and the garden's time. */
  readonly soil: SoilOf;
  readonly clock: { readonly worldMs: number };
  readonly mould: MouldBalance;
  readonly plenty: Pick<SugarPlenty, 'told'>;
}

/** The nest's chambers, as the port answers them (M3-02c, ADR-0056). */
export class ChamberAnswers {
  readonly #parts: ChamberParts;
  /** The weather of the answer being made. */
  #weather: WeatherKind | null = null;

  constructor(parts: ChamberParts) {
    this.#parts = parts;
  }

  info(
    colony: Colony,
    weather: WeatherKind | null,
    zoneMoisture: (zone: number) => number | null,
  ): ChambersInfo {
    const { zones, resting, brood, store } = this.#parts;
    this.#weather = weather;
    const chambers = zones.map((zone) => this.#zone(zone, colony, zoneMoisture(zone.id), weather));
    resting.forEach((chamber, k) => {
      chambers.push(this.#chamber({ ...chamber, id: -1 - k }, 'rest', null));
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
      plenty: this.#parts.plenty.told(colony),
      treasury: treasuryOf(colony, store),
      mould: this.#mould(colony),
    };
  }

  /** What the mould rule goes by, while there is mould. */
  #mould({ waste, workers }: Colony): MouldInfo | null {
    if (!(waste.mouldMg > 0)) return null;
    const { mould } = this.#parts;
    const wasteFromMg = mouldyWasteFrom(workers, mould);
    return { wetFrom: mould.wetFrom, wasteMg: waste.nestMg, wasteFromMg };
  }

  #zone(
    zone: Zone,
    colony: Colony,
    moisture: number | null,
    weather: WeatherKind | null,
  ): ChamberInfo {
    const base = this.#chamber(zone, zone.purpose, moisture);
    const queen = colony.queen?.chamber === zone.id;
    const pick = {
      chosen: colony.winterChoice === zone.id,
      pickable: zone.purpose !== 'treasury',
    };
    const winter =
      colony.winterZone === zone.id ? { ants: colony.workers, room: colony.winterRoom } : null;
    // The founding chamber (M3-04) holds both: it is as full as its fuller half.
    const young = keepsBrood(zone) ? this.#young(zone, colony) : null;
    const food = keepsStores(zone) ? this.#foods(zone, colony) : null;
    if (!young && !food) return { ...base, ...pick, queen, winter };
    const youngShare = young ? (young.egg + young.larva + young.pupa) / young.room : 0;
    const proteinShare = food ? shareOf(food.protein) : 0;
    const sugarShare = food ? shareOf(food.sugar) : 0;
    const sunny = isSunZone(zone);
    const warmerC = sunny && weather ? SUN_WARMER_C[weather] : 0;
    const warm = base.tempC === null ? null : base.tempC + warmerC;
    const state = this.#state(Math.max(youngShare, proteinShare), sugarShare, colony);
    const mouldy = food !== null && colony.waste.mouldMg > 0;
    const held = { young, food, plan: this.#plan(zone), mouldy };
    return { ...base, ...pick, ...held, queen, sunny, tempC: warm, state, winter };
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

  #plan(zone: Zone): StorePlan | null {
    if (zone.purpose !== 'store') return null;
    const last = FOODS.filter((food) => this.#parts.store.onlyOne(zone, food));
    return { keeps: zone.keeps ?? 'mixed', last };
  }

  #food(zone: Zone, colony: Colony, resource: StoredFood) {
    const { store } = this.#parts;
    return {
      mg: store.lyingIn(colony.stores, zone, resource),
      roomMg: store.capacityOf(zone, resource),
      leavingMg: zone.leaving?.[resource] ?? 0,
      heapMg: store.halfOf(zone, resource) * (isWhole(zone, resource) ? 2 : 1),
    };
  }

  #chamber(
    place: RestChamber & { readonly id: number },
    use: ChamberInfo['use'],
    moisture: number | null,
  ): ChamberInfo {
    const { id, x, y, radiusX, radiusY } = place;
    const depthMm = (this.#parts.topVoxel - y) * this.#parts.voxelMm;
    const weather = this.#weather;
    // The soil's at its depth (M4-02).
    const tempC = weather
      ? this.#parts.soil.soilAt(depthMm, this.#parts.clock.worldMs, weather)
      : null;
    const shape = { id, use, x, y, radiusX, radiusY, depthMm };
    return {
      ...shape,
      sunny: false,
      queen: false,
      young: null,
      food: null,
      plan: null,
      moisture,
      tempC,
      state: 'ok',
      winter: null,
      chosen: false,
      pickable: false,
      mouldy: false,
    };
  }

  /** `share`: the young's or the protein's, whichever is fuller; much sugar may be good news. */
  #state(share: number, sugar: number, colony: Colony): ChamberState {
    // Nobody sets off for more from just below full on, so a full chamber seldom shows 100%.
    if (share >= FULL_FROM) return 'full';
    if (sugar >= FULL_FROM) return this.#parts.plenty.told(colony) ? 'plenty' : 'full';
    return Math.max(share, sugar) >= this.#parts.fillingFrom ? 'filling' : 'ok';
  }
}

const FULL_FROM = 0.95;

const FOODS = ['sugar', 'protein'] as const;

/** How full the chamber is of a food it keeps; what only leaves it does not fill it. */
const shareOf = ({ mg, roomMg, leavingMg }: ChamberFood) => (roomMg > leavingMg ? mg / roomMg : 0);

const tenth = (mg: number) => Math.round(mg * 10) / 10;

/** The treasuries' rare materials and room (M5-05a); null without a treasury. */
function treasuryOf(colony: Colony, store: StoreRoom): TreasuryInfo | null {
  const roomMg = store.treasuryCapacity();
  if (!(roomMg > 0)) return null;
  const { treasury } = colony;
  return {
    resinMg: tenth(treasury.amount('resin')),
    needlesMg: tenth(treasury.amount('needles')),
    violetSeedMg: tenth(treasury.amount('violetSeed')),
    chitinMg: tenth(treasury.amount('chitin')),
    roomMg: tenth(roomMg),
  };
}
