import { AWAY_BALANCE } from '@content/balance/away';
import { BROOD_BALANCE } from '@content/balance/brood';
import { COLONY_WANDER } from '@content/balance/colony';
import { LABOR_BALANCE } from '@content/balance/labor';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { BroodChambers } from '@domain/colony/BroodChambers';
import type { Rng } from '@domain/core/Rng';
import type { AgentLabor } from '@domain/labor/AgentLabor';
import { AgentReseater } from '@domain/labor/away/AgentReseater';
import { AwayDiscovery } from '@domain/labor/away/AwayDiscovery';
import { AwayNursing } from '@domain/labor/away/AwayNursing';
import { AwayRoster } from '@domain/labor/away/AwayRoster';
import type { Spot } from '@domain/labor/away/AwayStep';
import { AwayTrips } from '@domain/labor/away/AwayTrips';
import { AwayWork } from '@domain/labor/away/AwayWork';
import { ThroughputLabor } from '@domain/labor/away/ThroughputLabor';
import type { LaborPlaces, SurfaceCells } from '@domain/labor/brain/LaborPlaces';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import type { DemandPlanner } from '@domain/labor/DemandPlanner';
import type { LaborAllocator } from '@domain/labor/LaborAllocator';
import type { DirectiveView, Pacer } from '@domain/labor/LaborSystems';
import type { NpcBrain } from '@domain/labor/NpcBrain';
import type { WorldOps } from '@domain/labor/WorldOps';
import type { AphidMove } from '@domain/world/AphidMove';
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
  readonly garden: GardenBlueprint;
  readonly pacer: Pacer | null;
  readonly live: AgentLabor;
  readonly rng: Rng;
  /** The directives as a decision note's shift moves them (M2-06b). */
  readonly directives: DirectiveView;
  /** The aphids the tenders carry to a new plant (M2-08c). */
  readonly aphidMove: AphidMove;
  /** The brood chambers' room (M3-02c); null: no limit. */
  readonly chambers: BroodChambers | null;
}

/** The time-away labour (ADR-0037) on the same jobs, trip times and world operations as the ants. */
export function createAwayLabor(input: AwayLaborInput): AwayLabor {
  const { garden, labor } = input;
  const entrance: Spot = { x: garden.entrance.x, z: garden.entrance.z };
  const plants: Spot[] = garden.plants.map((plant) => ({ x: plant.x, z: plant.z }));
  const midden: Spot | null = garden.midden ? { x: garden.midden.x, z: garden.midden.z } : null;
  const trips = new AwayTrips(tripBalance());
  const throughput = new ThroughputLabor({
    labor,
    allocator: input.allocator,
    roster: new AwayRoster({
      allocator: input.allocator,
      planner: input.planner,
      trips,
      balance: {
        distanceScaleMm: LABOR_BALANCE.distanceScaleMm,
        gatherBoost: LABOR_BALANCE.gatherBoost,
        detour: AWAY_BALANCE.trips.detour,
      },
      places: { entrance, plants, midden },
    }),
    work: new AwayWork({
      ops: input.ops,
      planner: input.planner,
      trips,
      balance: workBalance(),
      plants,
      midden,
      aphidMove: input.aphidMove,
    }),
    nursing: new AwayNursing(nursingBalance(), input.chambers ?? BroodChambers.unlimited()),
    discovery: new AwayDiscovery(
      {
        ...AWAY_BALANCE.find,
        gatherBoost: LABOR_BALANCE.gatherBoost,
        nearMm: LABOR_BALANCE.scout.nearMm,
      },
      input.planner,
      { plants, entrance },
    ),
    shelter: WEATHER_BALANCE.shelter,
    pacer: input.pacer,
    outsideTimeShare: AWAY_BALANCE.outsideTimeShare,
    layingMmPerS: tripBalance().speedMmPerS,
    directives: input.directives,
  });
  const reseater = new AgentReseater({
    labor,
    brain: input.brain,
    ops: input.ops,
    places: input.places,
    surface: input.surface,
    entrance,
    live: input.live,
    rng: input.rng,
  });
  return { labor: throughput, reseater };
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
    cropMg: LABOR_BALANCE.carry.cropMg,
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
  };
}
