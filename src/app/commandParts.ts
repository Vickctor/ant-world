import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { FOOD_BALANCE } from '@content/balance/food';
import { LABOR_BALANCE } from '@content/balance/labor';
import { NOTES_BALANCE } from '@content/balance/notes';
import { FOREST } from '@content/blueprints/forest';
import { WEATHER_COMMAND_HANDLERS } from '@domain/climate/weatherCommandHandlers';
import { COLONY_COMMAND_HANDLERS } from '@domain/colony/colonyCommandHandlers';
import type { StoreRoom } from '@domain/colony/StoreRoom';
import { WINTER_COMMAND_HANDLERS } from '@domain/colony/winterCommandHandlers';
import { rescueCommandHandlers } from '@domain/entrance/rescueCommandHandlers';
import { JOURNAL_COMMAND_HANDLERS } from '@domain/journal/journalCommandHandlers';
import { WORK_SHARE_COMMAND_HANDLERS } from '@domain/labor/workShareCommandHandlers';
import type { ChamberTurns } from '@domain/nest/ChamberTurns';
import { digCommandHandlers, type SoilDrop } from '@domain/nest/digCommandHandlers';
import { doorCommandHandlers } from '@domain/nest/doorCommandHandlers';
import type { NestArchitect } from '@domain/nest/NestArchitect';
import { storeCommandHandlers } from '@domain/nest/storeCommandHandlers';
import { turnCommandHandlers } from '@domain/nest/turnCommandHandlers';
import type { NoteOccasions } from '@domain/notes/NoteOccasions';
import { noteCommandHandlers } from '@domain/notes/noteCommandHandlers';
import type { observationCommandHandlers } from '@domain/progress/observationCommandHandlers';
import { PROGRESS_COMMAND_HANDLERS } from '@domain/progress/progressCommandHandlers';
import { CommandProcessor } from '@domain/sim/CommandProcessor';
import type { SoilMaterialTable } from '@domain/soil/SoilMaterial';
import { soilCommandHandlers } from '@domain/soil/soilCommandHandlers';
import { DAY_COMMAND_HANDLERS } from '@domain/time/dayCommandHandlers';
import { TIME_COMMAND_HANDLERS } from '@domain/time/timeCommandHandlers';
import type { FoodSpawner } from '@domain/world/FoodSpawner';
import { foodCommandHandlers } from '@domain/world/foodCommandHandlers';
import { GROUND_COMMAND_HANDLERS } from '@domain/world/groundCommandHandlers';
import { markCommandHandlers } from '@domain/world/markCommandHandlers';
import { SIGHT_COMMAND_HANDLERS } from '@domain/world/sightCommandHandlers';
import { PELLET_MM3 } from './colonyLabor';
import type { ColonyWork } from './colonyWork';
import { DIRECTIVE_HANDLERS } from './directiveSystems';
import type { MissionParts } from './missionParts';
import type { PlayerCommands } from './playerCommands';
import type { PreyParts } from './preyParts';
import type { RestoredWorld } from './restoreWorld';
import { rescueDepth } from './sealParts';
import { orderGround } from './squadParts';
import { chamberTurns, nestArchitect } from './zoneFollowers';

/** Where the player's dug soil goes, and who plans the chambers. */
export function digParts(world: RestoredWorld, work: ColonyWork): DigCommandParts {
  const { dry } = orderGround(world.ground);
  return {
    store: world.rooms.store,
    turns: chamberTurns(world),
    soil: soilDrop(world, work),
    architect: nestArchitect(world.nest, world.materials),
    free(x, z) {
      const shore = dry(x, z);
      return shore.x === x && shore.z === z && work.surface.nearestWalkable(x, z, 1) >= 0;
    },
  };
}

/** Where the debug panel's soil goes: the mound around the entrance (M3-01b). */
function soilDrop(world: RestoredWorld, work: ColonyWork): SoilDrop {
  return {
    mound: work.mound,
    pelletMm3: PELLET_MM3,
    entrance: world.ground.blueprint.entrance,
    ringMm: LABOR_BALANCE.dig.ringMm,
  };
}

export interface DigCommandParts {
  readonly store: StoreRoom;
  readonly turns: ChamberTurns;
  readonly soil: SoilDrop;
  readonly architect: NestArchitect;
  /** Whether an ant can stand at (x, z) in the garden, on dry ground (M8-04). */
  free(x: number, z: number): boolean;
}

/** Every command the player's interface may send. */
export function commandHandlers(
  materials: SoilMaterialTable,
  spawner: FoodSpawner,
  occasions: NoteOccasions,
  own: ReturnType<typeof observationCommandHandlers> &
    PlayerCommands &
    PreyParts['commands'] &
    MissionParts['commands'],
  dig: DigCommandParts,
): CommandProcessor {
  return new CommandProcessor({
    ...TIME_COMMAND_HANDLERS,
    ...soilCommandHandlers(materials),
    ...COLONY_COMMAND_HANDLERS,
    ...JOURNAL_COMMAND_HANDLERS,
    ...PROGRESS_COMMAND_HANDLERS,
    ...own,
    ...SIGHT_COMMAND_HANDLERS,
    ...GROUND_COMMAND_HANDLERS,
    ...foodCommandHandlers(spawner, FOOD_BALANCE.slotMs),
    ...WEATHER_COMMAND_HANDLERS,
    ...DAY_COMMAND_HANDLERS,
    ...WORK_SHARE_COMMAND_HANDLERS,
    ...DIRECTIVE_HANDLERS,
    ...WINTER_COMMAND_HANDLERS,
    ...rescueCommandHandlers(rescueDepth()),
    ...noteCommandHandlers(occasions, NOTES_BALANCE.shift.maxMs, NOTES_BALANCE.alarmMs),
    ...digCommandHandlers(LABOR_BALANCE.dig.marks, dig.soil, dig.architect),
    ...doorCommandHandlers(dig.architect, dig.free),
    ...storeCommandHandlers(dig.store),
    ...turnCommandHandlers(dig.turns),
    ...markCommandHandlers(DIRECTIVES_BALANCE.marks, {
      halfMm: FOREST.sizeMm / 2,
      gatherHalfMm: (FOREST.outer?.sizeMm ?? FOREST.sizeMm) / 2,
      entrance: FOREST.entrance,
    }),
  });
}
