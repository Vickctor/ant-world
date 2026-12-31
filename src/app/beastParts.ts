import { AMBUSH_SCARED_MS, ANTLION_BALANCE } from '@content/balance/ambush';
import {
  LIZARD_BALANCE,
  LIZARD_STONES,
  ROAM_BALANCE,
  TOAD_BALANCE,
} from '@content/balance/bigAnimals';
import { LADYBIRD_BALANCE } from '@content/balance/ladybird';
import { NOTES_BALANCE } from '@content/balance/notes';
import { PREY_BALANCE } from '@content/balance/prey';
import { WEATHER_BALANCE } from '@content/balance/weather';
import type { AmbushHabit } from '@domain/ambush/AmbushHabit';
import { AmbushSystem } from '@domain/ambush/AmbushSystem';
import { AntlionHabit } from '@domain/ambush/AntlionHabit';
import { ambushCommandHandlers } from '@domain/ambush/ambushCommandHandlers';
import { SeatPlaces, WaysidePlaces } from '@domain/ambush/LurkPlaces';
import { SitterHabit } from '@domain/ambush/SitterHabit';
import { epochMs } from '@domain/core/units';
import { Shelter } from '@domain/labor/Shelter';
import { LadybirdSystem } from '@domain/ladybird/LadybirdSystem';
import { ladybirdCommandHandlers } from '@domain/ladybird/ladybirdCommandHandlers';
import { DirectiveLens } from '@domain/notes/DirectiveLens';
import { RoamSystem } from '@domain/roam/RoamSystem';
import { RoamVisits } from '@domain/roam/RoamVisits';
import { roamCommandHandlers } from '@domain/roam/roamCommandHandlers';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { Calendar } from '@domain/time/Calendar';
import { CalendarDays } from '@domain/time/CalendarDays';
import { ALWAYS_SUMMER } from '@domain/time/Season';
import type { FoodLeaver } from '@domain/world/FoodLeaver';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import type { GardenGround } from '@domain/world/GardenGround';
import { foodLeaver } from './birdParts';
import type { ColonyWork } from './colonyWork';
import { looseSoil, sittingRoom } from './looseSoil';
import type { RestoredWorld } from './restoreWorld';
import { antWays } from './webParts';

/** The forest's beasts that the colony has to do with (MV-04, MV-05): their rules and commands. */
export interface BeastParts {
  readonly systems: readonly SimSystem[];
  /** Those that pass through; reckoned with right before the birds, whose watch it reads. */
  readonly roamers: SimSystem;
  readonly roams: RoamVisits;
  /** What any animal lets fall. */
  readonly leaver: FoodLeaver;
  readonly commands: ReturnType<typeof ambushCommandHandlers> &
    ReturnType<typeof roamCommandHandlers> &
    ReturnType<typeof ladybirdCommandHandlers>;
}

export function beastParts(
  world: RestoredWorld,
  work: ColonyWork,
  calendar: Calendar,
  spawner: FoodSpawner,
): BeastParts {
  const { difficulty, ground, state, weather } = world;
  const { seed } = state.config;
  const seasons = state.season ?? ALWAYS_SUMMER;
  const days = new CalendarDays(calendar);
  const { awayStepMs } = PREY_BALANCE;
  const leaver = foodLeaver(world, spawner, work);
  const ambushes = new AmbushSystem({
    ...{ seed, difficulty, awayStepMs, habits: habits(world, work, days) },
    scaredMs: AMBUSH_SCARED_MS,
    shelter: new Shelter(WEATHER_BALANCE.shelter, new DirectiveLens(NOTES_BALANCE.shift), weather),
  });
  const { plants, entrance } = ground.blueprint;
  const ladybirds = new LadybirdSystem({
    ...{ seed, days, seasons, plants, balance: LADYBIRD_BALANCE, awayStepMs },
  });
  const roams = new RoamVisits({
    ...{ seed, days, entrance, balance: ROAM_BALANCE, trunks: trunksOf(ground) },
    dayOfYear: (worldMs) => calendar.dayOfYear(epochMs(worldMs)),
  });
  return {
    systems: [ambushes, ladybirds],
    roamers: new RoamSystem({ seed, visits: roams, leaver, balance: ROAM_BALANCE, awayStepMs }),
    ...{ roams, leaver },
    commands: {
      ...ambushCommandHandlers(ambushes),
      ...ladybirdCommandHandlers(ladybirds),
      ...roamCommandHandlers(roams),
    },
  };
}

/** Who lies in wait, and where: the antlion, the toad (MV-05) and the lizard. */
function habits(
  { ground, state }: RestoredWorld,
  work: ColonyWork,
  days: CalendarDays,
): AmbushHabit[] {
  const { seed } = state.config;
  const seasons = state.season ?? ALWAYS_SUMMER;
  const { entrance } = ground.blueprint;
  const routes = antWays(work);
  const wayside = { routes, entrance };
  const sandy = new WaysidePlaces({
    ...{ ...wayside, isFit: looseSoil(ground), balance: ANTLION_BALANCE },
  });
  const roomy = new WaysidePlaces({
    ...{ ...wayside, isFit: sittingRoom(ground), balance: TOAD_BALANCE },
  });
  return [
    new AntlionHabit({ seed, seasons, places: sandy, balance: ANTLION_BALANCE }),
    new SitterHabit('toad', { seed, days, seasons, places: roomy, balance: TOAD_BALANCE }),
    new SitterHabit('lizard', {
      ...{ seed, days, seasons, balance: LIZARD_BALANCE },
      places: new SeatPlaces(warmStones(ground)),
    }),
  ];
}

/** The stones a lizard lies on. */
function warmStones({ blueprint }: GardenGround) {
  const { leastMm, withinMm } = LIZARD_STONES;
  const { entrance, stones } = blueprint;
  return stones.filter(
    ({ x, z, radiusMm }) =>
      radiusMm >= leastMm && Math.hypot(x - entrance.x, z - entrance.z) < withinMm,
  );
}

/** What even a hedgehog has to walk round. */
function trunksOf({ forest }: GardenGround) {
  return (forest?.trunks ?? []).map(({ x, z, radiusMm }) => ({ x, z, radius: radiusMm }));
}
