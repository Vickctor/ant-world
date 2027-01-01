import type { WeatherKind } from '@domain/climate/Weather';
import { STAGE_EGG, STAGE_LARVA, STAGE_PUPA } from '@domain/colony/Brood';
import type { BroodChambers } from '@domain/colony/BroodChambers';
import type { Colony } from '@domain/colony/Colony';
import type { StoreRoom } from '@domain/colony/StoreRoom';
import { type ChamberTurns, hollowId, isTaken } from '@domain/nest/ChamberTurns';
import { isSunZone, SUN_WARMER_C } from '@domain/nest/SunChamber';
import { youngIn } from '@domain/rules/ChamberTurning';
import { type MouldBalance, mouldyWasteFrom } from '@domain/rules/Mould';
import type { SugarPlenty } from '@domain/rules/SugarPlenty';
import type { SimState } from '@domain/sim/SimState';
import type { SoilOf } from '@domain/time/Season';
import {
  CHAMBER_PURPOSES,
  type ChamberShape,
  isWhole,
  keepsStores,
  livable,
  type StoredFood,
  type Zone,
} from '@domain/world/Zone';
import type {
  ChamberFood,
  ChamberInfo,
  ChamberState,
  ChambersInfo,
  ChamberTurn,
  MouldInfo,
  StorePlan,
  TreasuryInfo,
} from '../chamberInfo';

/** What the chambers' other uses are decided from (M8-23). */
type TurnState = Pick<SimState, 'colony' | 'zones' | 'temporary' | 'weather'>;

export interface ChamberParts {
  /** The nest's zones by id, the same array as chambers are dug. */
  readonly zones: readonly Zone[];
  /** The starting nest's chambers without a purpose; each until it gets one (M8-23). */
  readonly hollows: readonly ChamberShape[];
  readonly turns: ChamberTurns;
  /** How many ants rest chamber `zone` gives room for. */
  readonly restRoom: (zone: Zone) => number;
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
    state: TurnState,
    colony: Colony,
    zoneMoisture: (zone: number) => number | null,
  ): ChambersInfo {
    const { zones, hollows, brood, store } = this.#parts;
    const weather = state.weather?.kind ?? null;
    this.#weather = weather;
    const chambers = zones.map((zone) => {
      const info = this.#zone(zone, colony, zoneMoisture(zone.id), weather);
      return { ...info, turns: this.#turns(state, zone.id) };
    });
    hollows.forEach((chamber, k) => {
      if (isTaken(chamber, zones)) return;
      const id = hollowId(k);
      const info = this.#chamber({ ...chamber, id }, 'hollow', null);
      chambers.push({ ...info, turns: this.#turns(state, id) });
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
    return { wetFrom: mould.wetFrom, wasteMg: waste.looseMg, wasteFromMg };
  }

  #zone(
    zone: Zone,
    colony: Colony,
    moisture: number | null,
    weather: WeatherKind | null,
  ): ChamberInfo {
    const base = this.#chamber(zone, zone.purpose, moisture);
    const queen = colony.queen?.chamber === zone.id;
    const use = this.#use(zone, colony);
    // The founding chamber (M3-04) holds both: it is as full as its fuller half.
    const nursery = zone.purpose === 'brood' || zone.purpose === 'founding';
    const young = nursery ? this.#young(zone, colony) : null;
    const food = keepsStores(zone) ? this.#foods(zone, colony) : null;
    if (!young && !food) return { ...base, ...use, queen };
    const youngShare = young?.room ? (young.egg + young.larva + young.pupa) / young.room : 0;
    const proteinShare = food ? shareOf(food.protein) : 0;
    const sugarShare = food ? shareOf(food.sugar) : 0;
    const sunny = isSunZone(zone);
    const warmerC = sunny && weather ? SUN_WARMER_C[weather] : 0;
    const warm = base.tempC === null ? null : base.tempC + warmerC;
    const state = this.#state(Math.max(youngShare, proteinShare), sugarShare, colony);
    const mouldy = food !== null && colony.waste.mouldMg > 0;
    const held = { young, food, plan: this.#plan(zone), mouldy };
    return { ...base, ...use, ...held, queen, sunny, tempC: warm, state };
  }

  /** What `zone` is used for now, and what the player may have it used for. */
  #use(zone: Zone, colony: Colony) {
    const { id, turning, purpose } = zone;
    return {
      chosen: colony.winterChoice === id,
      pickable: livable(zone) && !turning,
      turning: turning ? { to: turning, young: youngIn(colony.brood, id) } : null,
      stuck: this.#stuck(zone, colony),
      restRoom: purpose === 'rest' ? this.#parts.restRoom(zone) : null,
      wasteMg: purpose === 'waste' ? this.#wasteIn(colony) : null,
      winter: colony.winterZone === id ? { ants: colony.workers, room: colony.winterRoom } : null,
    };
  }

  /** One waste chamber's share of the waste kept apart. */
  #wasteIn({ waste }: Colony): number {
    let chambers = 0;
    for (const { purpose } of this.#parts.zones) if (purpose === 'waste') chambers++;
    return waste.apartMg / chambers;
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
    if (zone.purpose !== 'store' || zone.turning) return null;
    const last = FOODS.filter((food) => this.#parts.store.onlyOne(zone, food));
    return { keeps: zone.keeps ?? 'mixed', last };
  }

  /** What chamber `id` could be for instead, without what the colony cannot make yet. */
  #turns(state: TurnState, id: number): ChamberTurn[] {
    const { turns, zones } = this.#parts;
    if (!turns.canTurn(zones, id)) return [];
    const purposes = CHAMBER_PURPOSES.map((purpose) => {
      return { purpose, refused: turns.refusal(state, id, purpose) };
    });
    return purposes.filter(({ refused }) => refused !== 'no-change' && refused !== 'locked');
  }

  /** Whether the ants have nowhere to take what is to leave `zone`. */
  #stuck(zone: Zone, { stores, brood }: Colony): boolean {
    const { store, brood: nurseries } = this.#parts;
    const { leaving, turning, id } = zone;
    if (leaving) return FOODS.every((food) => !leaving[food] || !store.roomFor(stores, food));
    if (!turning || turning === 'brood' || youngIn(brood, id) === 0) return false;
    return nurseries.next(brood, id) < 0;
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
    place: ChamberShape & { readonly id: number },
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
      turning: null,
      turns: [],
      stuck: false,
      restRoom: null,
      wasteMg: null,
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
