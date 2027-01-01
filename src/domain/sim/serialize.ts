import type { Colony } from '../colony/Colony';
import { Queen } from '../colony/Queen';
import { OPEN_SEAL } from '../entrance/EntranceSeal';
import { NO_GUARD } from '../guard/Guards';
import { NO_MISSIONS } from '../missions/MissionLog';
import { NO_OBSERVATIONS } from '../progress/ObservationLog';
import { NO_SIGHTINGS } from '../progress/SightingLog';
import type { VoxelGrid } from '../soil/VoxelGrid';
import type { SavedColony, SavedVoxelGrid, SaveGame } from './SaveGame';
import type { SimState } from './SimState';
import type { SystemScheduler } from './SystemScheduler';

/**
 * The model as a save, taken at a tick boundary. Everything is copied, so the game can step
 * on while the copy is being written. `pendingMs`: the time its loop has credited but not
 * stepped yet (M2-02b).
 */
export function serialize(state: SimState, scheduler: SystemScheduler, pendingMs = 0): SaveGame {
  const clock = state.clock.state();
  return {
    config: { ...state.config },
    time: {
      ...clock,
      phase: state.time.phase,
      bioScaleOverride: state.time.bioScaleOverride,
      worldScaleOverride: state.time.worldScaleOverride,
      pendingMs,
    },
    rng: state.rng.states(),
    systems: scheduler.timings(),
    world: {
      nest: state.nest ? saveGrid(state.nest) : null,
      colony: state.colony ? saveColony(state.colony) : null,
      food: state.food
        ? { lastSlot: state.food.lastSlot, items: state.food.items.map((item) => item.data()) }
        : null,
      labor: state.labor ? state.labor.save() : null,
      aphids: state.aphids ? state.aphids.save() : null,
      marks: state.marks ? state.marks.save() : null,
      grounds: state.grounds ? state.grounds.data() : null,
      ...digWorld(state),
      ...skyWorld(state),
      day: state.day ? state.day.save() : null,
      season: state.season ? state.season.save() : null,
      prey: state.prey ? state.prey.save() : null,
      sight: state.sight ? state.sight.data() : null,
    },
    directives: saveDirectives(state),
    chronicle: state.chronicle.data(),
    progress: saveProgress(state),
  };
}

/** The journal: the stamps, the observations, the animals watched, the missions and the years. */
function saveProgress(state: SimState): SaveGame['progress'] {
  if (!state.progress) return null;
  return {
    stamps: state.progress.data(),
    observations: state.observations?.data() ?? NO_OBSERVATIONS,
    sightings: state.sightings?.data() ?? NO_SIGHTINGS,
    missions: state.missions?.data() ?? NO_MISSIONS,
    year: state.year?.data ?? null,
  };
}

/** The weather, the storyteller, the web spider, the birds, the special areas and the soil's moisture. */
function skyWorld(state: SimState) {
  const { weather, story, webs, wilds, birds, ambushes, ladybirds, works, moisture } = state;
  return {
    weather: weather ? weather.save() : null,
    story: story ? story.data() : null,
    flight: state.flight ? state.flight.data() : null,
    webs: webs ? webs.data() : null,
    wilds: wilds ? wilds.data() : null,
    birds: birds ? birds.data() : null,
    ambushes: ambushes ? ambushes.data() : null,
    ladybirds: ladybirds ? ladybirds.data() : null,
    works: works ? works.data() : null,
    moisture: moisture ? moisture.save() : null,
  };
}

/** What the player asked of the colony: the split, a note's shift, the squads, the trails. */
function saveDirectives({ shares, temporary, squads, trails }: SimState): SaveGame['directives'] {
  if (!shares) return null;
  return {
    workShares: shares.ratio(),
    crew: shares.crew(),
    shift: temporary?.data() ?? null,
    alarm: temporary?.alarmUntil ?? null,
    seal: temporary?.seal.data() ?? OPEN_SEAL,
    rescue: temporary?.rescue?.data() ?? null,
    rules: temporary?.rules.data() ?? [],
    squads: squads?.data() ?? [],
    hurt: squads?.hurtAnts() ?? [],
    trails: trails?.data() ?? [],
    guard: squads?.guards?.data() ?? NO_GUARD,
    aphidEating: [...shares.eating],
  };
}

/** The digging, the mound and the dug chambers (M3-01 … M3-02). */
function digWorld(state: SimState) {
  return {
    digging: state.digging ? state.digging.save() : null,
    mound: state.mound ? state.mound.save() : null,
    zones: state.zones ? state.zones.save() : null,
    chamberPlans: state.zones?.savePlans() ?? [],
  };
}

function saveColony(colony: Colony): SavedColony {
  const { population, stores, waste } = colony;
  return {
    nextAntId: population.nextId,
    stores: {
      sugar: stores.amount('sugar'),
      protein: stores.amount('protein'),
      water: stores.amount('water'),
    },
    waste: waste.data(),
    brood: colony.brood.data(),
    hardship: colony.hardship.data(),
    corpses: colony.corpses.data(),
    departed: colony.departed.data(),
    record: colony.record.data(),
    projects: colony.projects.data(),
    treasury: colony.treasury.toData(),
    rearing: colony.rearing.data(),
    growth: colony.growth.data(),
    ration: colony.rationing.level,
    winterChoice: colony.winterChoice,
    quarantine: colony.quarantine,
    succession: colony.succession && { ...colony.succession },
    ants: population.agents.map((ant) => ({
      id: ant.id,
      caste: ant.caste,
      name: ant.name,
      bornAt: ant.bornAt,
      chamber: ant instanceof Queen ? ant.chamber : null,
      life: ant.life.data(),
      familiar: ant.familiar,
      leaving: ant.leaving,
      favourite: ant.favourite,
      size: ant.size,
      soldier: ant.soldier,
      condition: ant instanceof Queen ? ant.condition : null,
    })),
  };
}

function saveGrid(grid: VoxelGrid): SavedVoxelGrid {
  return {
    sx: grid.sx,
    sy: grid.sy,
    sz: grid.sz,
    voxelMm: grid.voxelMm,
    outside: grid.outsideMaterial,
    materials: grid.copyMaterials(),
  };
}
