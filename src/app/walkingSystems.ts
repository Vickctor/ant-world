import { LABOR_BALANCE } from '@content/balance/labor';
import { NAVIGATION } from '@content/balance/navigation';
import { PLAYER_BALANCE } from '@content/balance/player';
import { WEATHER_BALANCE } from '@content/balance/weather';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { AgentLabor } from '@domain/labor/AgentLabor';
import type { BrainContext } from '@domain/labor/brain/BrainContext';
import { NpcSystem } from '@domain/labor/LaborSystems';
import { Shelter } from '@domain/labor/Shelter';
import type { DirectiveLens } from '@domain/notes/DirectiveLens';
import { NestWalk } from '@domain/player/NestWalk';
import { PlayerMotion } from '@domain/player/PlayerMotion';
import { PlayerWalk } from '@domain/player/PlayerWalk';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { ColonyLaborInput } from './colonyLabor';
import type { LaborGraphs } from './laborGraphs';

/**
 * What walks the ants: the player's own every base step (M9-02), the colony's every NPC period,
 * with what keeps them in, their pace and the notes' shifts. Both read the same pace.
 */
export function walkingSystems(
  input: ColonyLaborInput,
  live: AgentLabor,
  directives: DirectiveLens,
  world: LaborGraphs,
): { readonly walk: PlayerWalk; readonly systems: readonly SimSystem[] } {
  const weather = input.weather ?? null;
  const context = brainContext(input);
  const shelter = new Shelter(WEATHER_BALANCE.shelter, directives, weather);
  const walk = playerWalk(input, world);
  const { areas } = input.ground;
  const motion = new PlayerMotion(
    walk,
    { ...PLAYER_BALANCE, loadedTimes: LABOR_BALANCE.carry.speedFactor },
    context,
    (x, z) => areas?.paceAt(x, z) ?? 1,
  );
  const npc = new NpcSystem(live, context, shelter, input.pacer, directives, weather);
  return { walk, systems: [motion, npc] };
}

/** Where the player's ant walks: the ground round its stones, and up its plants. */
function playerWalk({ ground, nest: grid }: ColonyLaborInput, world: LaborGraphs): PlayerWalk {
  const climbed = new Set(ground.blueprint.plants.map(({ x, z }) => `${x} ${z}`));
  return new PlayerWalk({
    surface: world.surface,
    halfMm: ground.halfMm,
    obstacles: ground.obstacles.filter(({ x, z }) => !climbed.has(`${x} ${z}`)),
    plants: world.plants,
    nest: new NestWalk(grid, world.nest, shaft()),
    entrance: { ...ground.blueprint.entrance, radiusMm: PLAYER_BALANCE.entranceMm },
    clearanceMm: NAVIGATION.antClearanceMm,
    climbMm: PLAYER_BALANCE.climbMm,
    stepOffMm: PLAYER_BALANCE.stepOffMm,
  });
}

/** The brain's view of the world, filled in place before every tick. */
function brainContext(input: ColonyLaborInput): BrainContext {
  return {
    colony: input.colony,
    food: input.food,
    aphids: input.aphids,
    shares: input.shares,
    marks: input.marks,
    squads: null,
    trails: null,
    prey: null,
    sheltering: false,
    outsideShare: 1,
    rally: false,
    digging: false,
    rescuing: false,
    hurry: 1,
    alarmed: false,
    help: null,
    resting: false,
    pace: 1,
    outdoorPace: 1,
    events: { emit: () => {} },
    tick: 0,
    simMs: 0,
    dtMs: 0,
    bioMs: 0,
    dtBio: 0,
  };
}

/** The entrance shaft's middle, in the nest's own mm. */
function shaft(): { x: number; z: number } {
  const { entranceXVoxel, thicknessVoxels, tunnelDepthVoxels, voxelMm } = NEST_SLICE;
  const z = (thicknessVoxels - tunnelDepthVoxels / 2) * voxelMm;
  return { x: (entranceXVoxel + 0.5) * voxelMm, z };
}
