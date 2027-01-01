import { CHRONICLE_BALANCE } from '@content/balance/chronicle';
import { DAY_BALANCE } from '@content/balance/day';
import { DIFFICULTIES } from '@content/balance/difficulty';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { GROUNDS_BALANCE } from '@content/balance/grounds';
import { LABOR_BALANCE } from '@content/balance/labor';
import { MORTALITY_BALANCE } from '@content/balance/mortality';
import { SIGHT_BALANCE } from '@content/balance/sight';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { WORKS_BALANCE } from '@content/balance/works';
import { YEAR_BALANCE } from '@content/balance/yearGoals';
import { FOREST } from '@content/blueprints/forest';
import { MISSION_BALANCE } from '@content/missions/missionBook';
import { OBSERVATION_BALANCE } from '@content/observations/observationBook';
import { AmbushWatch } from '../ambush/Ambush';
import { BirdWatch } from '../bird/BirdWatch';
import { Moisture } from '../climate/Moisture';
import { Weather } from '../climate/Weather';
import { Ant, antId } from '../colony/Ant';
import { Brood } from '../colony/Brood';
import { Colony } from '../colony/Colony';
import { ColonyRecord } from '../colony/ColonyRecord';
import { Corpses } from '../colony/Corpses';
import { Departed } from '../colony/Departed';
import { Hardship } from '../colony/Hardship';
import { Population } from '../colony/Population';
import { Queen } from '../colony/Queen';
import { Rationing } from '../colony/Rationing';
import { Rearing } from '../colony/Rearing';
import { Stores } from '../colony/Stores';
import { Treasury } from '../colony/Treasury';
import { Waste } from '../colony/Waste';
import { ColonyRules } from '../colonyRules/ColonyRules';
import { RngStreams } from '../core/RngStreams';
import { SeededRng } from '../core/SeededRng';
import { bioMs } from '../core/units';
import { BroodRescue } from '../entrance/BroodRescue';
import { EntranceSeal } from '../entrance/EntranceSeal';
import { NuptialFlight } from '../flight/NuptialFlight';
import { GrowthLevels } from '../growth/GrowthLevels';
import { Guards } from '../guard/Guards';
import { Chronicle } from '../journal/Chronicle';
import { WorkShares } from '../labor/WorkShares';
import { LadybirdWatch } from '../ladybird/LadybirdWatch';
import { MissionLog } from '../missions/MissionLog';
import { NestDigging } from '../nest/NestDigging';
import { startBlueprint } from '../nest/NestStart';
import { TemporaryDirectives } from '../notes/TemporaryDirectives';
import { MilestoneTracker } from '../progress/MilestoneTracker';
import { ObservationLog } from '../progress/ObservationLog';
import { SightingLog } from '../progress/SightingLog';
import { ColonyProjects } from '../projects/ColonyProjects';
import { VoxelGrid } from '../soil/VoxelGrid';
import { Squads } from '../squad/Squads';
import { Story } from '../story/Story';
import { DayCycle } from '../time/DayCycle';
import { GameClock } from '../time/GameClock';
import { TimeController } from '../time/TimeController';
import { Trails } from '../trail/Trails';
import { WebWatch } from '../web/WebWatch';
import { WILD_SITES } from '../wilds/passages';
import { Wilds } from '../wilds/Wilds';
import { Earthworks } from '../works/Earthworks';
import { AphidColonies } from '../world/AphidColony';
import { FoodItem } from '../world/FoodItem';
import { ForageGrounds, type SavedGrounds } from '../world/ForageGrounds';
import { GardenSight } from '../world/GardenSight';
import { MarkRegistry } from '../world/MarkRegistry';
import { NestZones } from '../world/NestZones';
import { SurfaceFood } from '../world/SurfaceFood';
import { SurfaceRaise } from '../world/SurfaceRaise';
import { nestZones } from '../world/Zone';
import { YearBook } from '../year/YearBook';
import type { SavedColony, SaveGame } from './SaveGame';
import type { SimState } from './SimState';

/**
 * Rebuilds the model from a validated save (`parseSaveGame`). The caller builds the systems
 * on it (some need the colony) and puts their last runs back with
 * `scheduler.restoreTimings(save.systems)`; stepping on from there gives the same states as a
 * run that never stopped.
 */
export function hydrate(save: SaveGame): SimState {
  const nest = save.world.nest;
  const grounds = save.world.grounds ? forageGrounds(save.config, save.world.grounds) : null;
  return {
    config: { ...save.config },
    ...restoreClocks(save),
    // A copy: the same save may be hydrated twice (tests, a retry after a failed start).
    nest: nest ? new VoxelGrid(nest, nest.materials.slice(), nest.outside) : null,
    colony: save.world.colony ? restoreColony(save.world.colony) : null,
    food: save.world.food
      ? new SurfaceFood(
          save.world.food.items.map((item) => new FoodItem(item)),
          save.world.food.lastSlot,
        )
      : null,
    aphids: save.world.aphids ? new AphidColonies(save.world.aphids) : null,
    // Needs the navigation graphs: the game restores it from `save.world.labor`.
    labor: null,
    // …and so do the garden's insects (`save.world.prey`, MS-08).
    prey: null,
    sight: save.world.sight
      ? new GardenSight(FOREST.sizeMm / 2, SIGHT_BALANCE, save.world.sight, FOREST.outer ?? null)
      : null,
    ...restoreDirectives(save.directives),
    grounds,
    marks: save.world.marks ? new MarkRegistry(save.world.marks, WILD_SITES, grounds) : null,
    digging: save.world.digging ? new NestDigging(save.world.digging) : null,
    mound: save.world.mound
      ? new SurfaceRaise(save.world.mound, LABOR_BALANCE.dig.mound.recentPellets)
      : null,
    zones: save.world.zones
      ? new NestZones(
          nestZones(startBlueprint(save.config.nest)),
          save.world.zones,
          save.world.chamberPlans,
        )
      : null,
    weather: save.world.weather
      ? new Weather(save.world.weather, WEATHER_BALANCE.historySlots)
      : null,
    ...restoreForest(save.world),
    moisture: save.world.moisture ? Moisture.restore(save.world.moisture) : null,
    // Older saves have no day: the game gives a garden one that follows the time of day.
    day: save.world.day ? new DayCycle(save.world.day, DAY_BALANCE) : null,
    // The year needs the player's calendar: the world builds it around the save (M4-01).
    season: null,
    chronicle: new Chronicle(save.chronicle, CHRONICLE_BALANCE.perDay),
    ...restoreProgress(save.progress),
  };
}

/** The foraging grounds of a game as `config` sets it up (MJ-01): fresh ones without `saved`. */
export function forageGrounds(
  { difficulty, seed }: SaveGame['config'],
  saved?: SavedGrounds,
): ForageGrounds {
  return new ForageGrounds(GROUNDS_BALANCE, DIFFICULTIES[difficulty].foraging, seed, saved);
}

/** The great events, the webs and the special areas; none in older saves: a garden gets new ones. */
function restoreForest(
  world: SaveGame['world'],
): Pick<
  SimState,
  'story' | 'flight' | 'webs' | 'wilds' | 'birds' | 'ambushes' | 'ladybirds' | 'works'
> {
  return {
    flight: world.flight ? new NuptialFlight(world.flight) : null,
    story: world.story ? new Story(world.story) : null,
    webs: world.webs ? new WebWatch(world.webs) : null,
    wilds: world.wilds ? new Wilds(world.wilds) : null,
    birds: world.birds ? new BirdWatch(world.birds) : null,
    ambushes: world.ambushes ? new AmbushWatch(world.ambushes) : null,
    ladybirds: world.ladybirds ? new LadybirdWatch(world.ladybirds) : null,
    works: world.works ? new Earthworks(world.works, WORKS_BALANCE, FOREST.entrance) : null,
  };
}

/** The clocks, the tempo and the random streams, as they were saved. */
function restoreClocks(save: SaveGame): Pick<SimState, 'clock' | 'time' | 'rng'> {
  const clock = new GameClock();
  clock.restore(save.time);
  const time = new TimeController(save.time.phase);
  time.setBioScaleOverride(save.time.bioScaleOverride);
  time.setWorldScaleOverride(save.time.worldScaleOverride);
  const rng = new RngStreams(new SeededRng(save.config.seed));
  rng.restore(save.rng);
  return { clock, time, rng };
}

/** The stamps, the observations and the missions; none without a colony. */
function restoreProgress(saved: SaveGame['progress']) {
  if (!saved) {
    return { progress: null, observations: null, sightings: null, missions: null, year: null };
  }
  return {
    progress: new MilestoneTracker(saved.stamps),
    observations: new ObservationLog(saved.observations, OBSERVATION_BALANCE.places),
    sightings: new SightingLog(saved.sightings),
    missions: new MissionLog(saved.missions, MISSION_BALANCE.remembered),
    year: new YearBook(saved.year, YEAR_BALANCE.records),
  };
}

/** The player's split, a note's shift, the squads and the trails; none without a colony. */
function restoreDirectives(saved: SaveGame['directives']) {
  if (!saved) return { shares: null, temporary: null, squads: null, trails: null };
  return {
    shares: new WorkShares(saved.workShares, saved.crew, saved.aphidEating),
    temporary: new TemporaryDirectives(
      saved.shift,
      saved.alarm,
      new EntranceSeal(saved.seal),
      saved.rescue && new BroodRescue(saved.rescue),
      new ColonyRules(saved.rules),
    ),
    squads: new Squads(
      saved.squads,
      saved.hurt,
      new Guards(saved.guard, DIRECTIVES_BALANCE.guards),
    ),
    trails: new Trails(saved.trails, DIRECTIVES_BALANCE.trails),
  };
}

function restoreColony(saved: SavedColony): Colony {
  const population = new Population(saved.nextAntId);
  for (const ant of saved.ants) {
    const id = antId(ant.id);
    const born = bioMs(ant.bornAt);
    population.add(
      ant.caste === 'queen'
        ? new Queen(id, born, ant.name, ant.chamber ?? 0, {
            ...ant,
            condition: ant.condition ?? 1,
          })
        : new Ant(id, ant.caste, born, ant.name, ant),
    );
  }
  // A colony from before M1-04 has no stores, one from before M1-09 no water: the game gives
  // it the starting reserve.
  const stores = saved.stores;
  // One from before M1-10 starts clean.
  return new Colony(
    population,
    stores ? new Stores({ ...stores, water: stores.water ?? 0 }) : undefined,
    saved.waste ? new Waste(saved.waste) : undefined,
    // One from before M2-01 has no young yet.
    new Brood(saved.brood ?? null),
    {
      hardship: new Hardship(saved.hardship),
      corpses: new Corpses(saved.corpses),
      departed: new Departed(MORTALITY_BALANCE.rememberedAnts, saved.departed),
      record: new ColonyRecord(saved.record),
      projects: new ColonyProjects(saved.projects),
      treasury: new Treasury(saved.treasury),
      rearing: new Rearing(saved.rearing),
      growth: new GrowthLevels(saved.growth),
      rationing: new Rationing(saved.ration),
      winterChoice: saved.winterChoice,
      quarantine: saved.quarantine,
      succession: saved.succession,
    },
  );
}
