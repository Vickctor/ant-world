import { AWAY_BALANCE } from '@content/balance/away';
import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_WANDER } from '@content/balance/colony';
import { LABOR_BALANCE } from '@content/balance/labor';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { BroodChambers } from '@domain/colony/BroodChambers';
import type { Rng } from '@domain/core/Rng';
import type { AgentLabor } from '@domain/labor/AgentLabor';
import { AgentReseater } from '@domain/labor/away/AgentReseater';
import { AwayBuilding } from '@domain/labor/away/AwayBuilding';
import { AwayDigging, type DigWays } from '@domain/labor/away/AwayDigging';
import { AwayDiscovery } from '@domain/labor/away/AwayDiscovery';
import { AwayEggs } from '@domain/labor/away/AwayEggs';
import { AwayExploring } from '@domain/labor/away/AwayExploring';
import { AwayNursing } from '@domain/labor/away/AwayNursing';
import { AwayRoster } from '@domain/labor/away/AwayRoster';
import type { Spot } from '@domain/labor/away/AwayStep';
import { AwayTrips } from '@domain/labor/away/AwayTrips';
import { AwayWork } from '@domain/labor/away/AwayWork';
import { ThroughputLabor } from '@domain/labor/away/ThroughputLabor';
import type { DigSite } from '@domain/labor/brain/Digging';
import type { LaborPlaces, SurfaceCells } from '@domain/labor/brain/LaborPlaces';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import type { DemandPlanner } from '@domain/labor/DemandPlanner';
import type { LaborAllocator } from '@domain/labor/LaborAllocator';
import type { DirectiveView, Pacer } from '@domain/labor/LaborSystems';
import type { NpcBrain } from '@domain/labor/NpcBrain';
import type { WeatherPace } from '@domain/labor/WeatherPace';
import type { WorldOps } from '@domain/labor/WorldOps';
import type { NestDoors } from '@domain/nest/NestDoors';
import type { BuildSites } from '@domain/works/BuildSite';
import type { DepotStore } from '@domain/works/DepotStore';
import type { AphidEggMove } from '@domain/world/AphidEggMove';
import type { AphidMove } from '@domain/world/AphidMove';
import type { ForestAreas } from '@domain/world/ForestAreas';
import type { GardenBlueprint } from '@domain/world/GardenBlueprint';

/** The colony's work while it is away (M2-05): the labour that stands in for the ants, and the reseater. */
export interface AwayLabor {
  readonly labor: ThroughputLabor;
  readonly reseater: AgentReseater;
}

export interface AwayLaborInput {
  readonly labor: ColonyLabor;
  readonly allocator: LaborAllocator;
  readonly planner: DemandPlanner;
  readonly ops: WorldOps;
  readonly brain: NpcBrain;
  readonly places: LaborPlaces;
  readonly surface: SurfaceCells;
  /** The nest's ways out (M8-04); none in tests: the entrance alone. */
  readonly doors?: NestDoors | null;
  readonly garden: GardenBlueprint;
  /** The forest's areas (M7-04): ferns and moss slow the ants. */
  readonly areas: ForestAreas | null;
  readonly pacer: Pacer | null;
  /** The snow and the cold (M4-01b, M4-02); none in tests. */
  readonly weather?: WeatherPace | null;
  readonly live: AgentLabor;
  readonly rng: Rng;
  /** The directives as a decision note's shift moves them (M2-06b). */
  readonly directives: DirectiveView;
  /** The aphids the tenders carry to a new plant (M2-08c). */
  readonly aphidMove: AphidMove;
  readonly eggMove: AphidEggMove;
  /** The depots in the garden (M8-03); null: none. */
  readonly depots: DepotStore | null;
  /** The brood chambers' room (M3-02c); null: no limit. */
  readonly chambers: BroodChambers | null;
  /** Where the diggers dig, and the nest's ways to it (M3-03); null where nobody digs. */
  readonly dig: {
    readonly site: DigSite;
    readonly ways: DigWays;
    /** What they build in the garden (M8-02), and a pellet's volume (mm³). */
    readonly works: BuildSites | null;
    readonly pelletMm3: number;
  } | null;
}

/** The time-away labour (ADR-0037) on the same jobs, trip times and world operations as the ants. */
export function createAwayLabor(input: AwayLaborInput): AwayLabor {
  const { garden, labor } = input;
  const entrance: Spot = { x: garden.entrance.x, z: garden.entrance.z };
  const plants: Spot[] = garden.plants.map((plant) => ({ x: plant.x, z: plant.z }));
  const midden: Spot | null = garden.midden ? { x: garden.midden.x, z: garden.midden.z } : null;
  const trips = new AwayTrips(tripBalance());
  const digging = awayDigging(input, trips, entrance);
  const throughput = new ThroughputLabor({
    labor,
    allocator: input.allocator,
    roster: new AwayRoster({
      ...{ allocator: input.allocator, planner: input.planner, trips },
      balance: {
        distanceScaleMm: LABOR_BALANCE.distanceScaleMm,
        gatherBoost: LABOR_BALANCE.gatherBoost,
        detour: AWAY_BALANCE.trips.detour,
      },
      places: { entrance, plants, midden, areas: input.areas, doors: input.doors },
      depots: input.depots,
    }),
    work: new AwayWork({
      ops: input.ops,
      planner: input.planner,
      trips,
      balance: workBalance(),
      plants,
      midden,
      aphidMove: input.aphidMove,
      eggs: new AwayEggs(input.eggMove, AWAY_BALANCE.carryAphidShare, plants.length),
      digging,
      building: awayBuilding(input, trips, entrance),
      depots: input.depots,
    }),
    nursing: new AwayNursing(nursingBalance(), input.chambers ?? BroodChambers.unlimited()),
    discovery: new AwayDiscovery(
      {
        ...AWAY_BALANCE.find,
        gatherBoost: LABOR_BALANCE.gatherBoost,
        nearMm: LABOR_BALANCE.scout.nearMm,
        far: garden.outer
          ? { ...AWAY_BALANCE.farFind, innerHalfMm: garden.outer.innerMm / 2 }
          : null,
      },
      input.planner,
      { plants, entrance },
    ),
    exploring: new AwayExploring(
      { ...AWAY_BALANCE.explore, reach: LABOR_BALANCE.scout.reach },
      entrance,
    ),
    shelter: WEATHER_BALANCE.shelter,
    pacer: input.pacer,
    weather: input.weather ?? null,
    outsideTimeShare: AWAY_BALANCE.outsideTimeShare,
    layingMmPerS: tripBalance().speedMmPerS,
    directives: input.directives,
  });
  return { labor: throughput, reseater: reseaterOf(input, entrance) };
}

/** Seats the ants again where the away labour left them. */
function reseaterOf(input: AwayLaborInput, entrance: Spot): AgentReseater {
  const { labor, brain, ops, places, surface, live, rng } = input;
  const dig = input.dig?.site ?? null;
  return new AgentReseater({ labor, brain, ops, places, surface, entrance, live, rng, dig });
}

/**
 * The digging while away (M3-03): the same front, and the walking diggers' mound cells as
 * places, each pellet's drawn from the `npc` stream as theirs are.
 */
function awayDigging(input: AwayLaborInput, trips: AwayTrips, entrance: Spot): AwayDigging | null {
  const dig = input.dig;
  if (!dig) return null;
  const at = new Float32Array(6);
  const spots = (cells: readonly number[] = []): Spot[] =>
    cells.map((cell) => {
      input.surface.anchor(cell, at, 0);
      return { x: at[0] ?? 0, z: at[2] ?? 0 };
    });
  const mound = spots(input.places.mound);
  let second: { xVoxel: number; mound: Spot[] } | null = null;
  input.doors?.follow(({ xVoxel }) => {
    second = { xVoxel, mound: spots(input.places.secondMound) };
  });
  return new AwayDigging({
    ops: input.ops,
    trips,
    site: dig.site,
    ways: dig.ways,
    mound,
    second: () => second,
    entrance,
    rng: input.rng,
    efficiency: AWAY_BALANCE.efficiency.dig,
  });
}

/** The earthworks in the garden while away (M8-02). */
function awayBuilding(input: AwayLaborInput, trips: AwayTrips, entrance: Spot) {
  const { dig, ops } = input;
  if (!dig?.works) return null;
  const { works: sites, pelletMm3 } = dig;
  const efficiency = AWAY_BALANCE.efficiency.build;
  return new AwayBuilding({ ops, trips, sites, entrance, pelletMm3, efficiency });
}

/** The nurses' rounds and carrying while away (content/balance/away.ts, labor.ts, brood.ts). */
function nursingBalance() {
  return {
    ...AWAY_BALANCE.nursing,
    carryShare: LABOR_BALANCE.nurse.carryShare,
    carry: BROOD_BALANCE.carry,
    queenNurses: LABOR_BALANCE.nurse.queenNurses,
  };
}

/** What the time-away work achieves (content/balance/away.ts, labor.ts). */
function workBalance() {
  return {
    efficiency: AWAY_BALANCE.efficiency,
    tendStandShare: AWAY_BALANCE.tendStandShare,
    carryAphidShare: AWAY_BALANCE.carryAphidShare,
    cropFullShare: LABOR_BALANCE.tend.fullShare,
    cleanLoadMg: LABOR_BALANCE.clean.loadMg,
    tendRoundMs: LABOR_BALANCE.tend.roundMs,
    tendMaxTripMs: LABOR_BALANCE.tend.maxTripMs,
  };
}

/** A trip's parts: the ants' pace and work times (content/balance/labor.ts, colony.ts, away.ts). */
function tripBalance() {
  const [slow, fast] = COLONY_WANDER.worker.speedMmPerS;
  return {
    speedMmPerS: (slow + fast) / 2,
    loadedFactor: LABOR_BALANCE.carry.speedFactor,
    nestLegMm: LABOR_BALANCE.nestDistanceMm,
    detour: AWAY_BALANCE.trips.detour,
    biteMs: LABOR_BALANCE.work.biteMs,
    drinkMs: LABOR_BALANCE.work.drinkMs,
    unloadMs: LABOR_BALANCE.work.unloadMs,
    tendRoundMs: LABOR_BALANCE.tend.roundMs,
    climbMm: AWAY_BALANCE.trips.climbMm,
    pickMs: LABOR_BALANCE.clean.pickMs,
    dumpMs: LABOR_BALANCE.clean.dumpMs,
    digMs: LABOR_BALANCE.dig.digMs,
    dropMs: LABOR_BALANCE.dig.dropMs,
    takeMs: LABOR_BALANCE.build.takeMs,
    placeMs: LABOR_BALANCE.build.placeMs,
    moundMm: (LABOR_BALANCE.dig.ringMm[0] + LABOR_BALANCE.dig.ringMm[1]) / 2,
  };
}
