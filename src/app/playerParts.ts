import { PlayerAnswer, type PlayerAnswers } from '@application/playerInfo';
import { SmellAnswers } from '@application/queries/smellAnswers';
import { DIRECTIVES_BALANCE } from '@content/balance/directives';
import { HUD_BALANCE } from '@content/balance/hud';
import { PLAYER_BALANCE } from '@content/balance/player';
import { PREY_BALANCE } from '@content/balance/prey';
import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import { WORKS_BALANCE } from '@content/balance/works';
import { NEST_SLICE } from '@content/blueprints/nestSlice';
import type { ColonyLabor } from '@domain/labor/ColonyLabor';
import type { LaborGraphs } from '@domain/labor/places/laborGraphs';
import { NestDoors } from '@domain/nest/NestDoors';
import { NestWalk } from '@domain/player/NestWalk';
import { PlayerFight } from '@domain/player/PlayerFight';
import { PlayerGround } from '@domain/player/PlayerGround';
import { PlayerTrail } from '@domain/player/PlayerTrail';
import { PlayerWalk } from '@domain/player/PlayerWalk';
import { PlayerWork, type PlayerWorkParts } from '@domain/player/PlayerWork';
import type { SimState } from '@domain/sim/SimState';
import { forestObstacles } from '@domain/world/forestGround';
import type { GardenGround } from '@domain/world/GardenGround';
import type { GroundObstacle } from '@domain/world/SurfaceNav';
import type { ColonyLaborInput } from './colonyWork';
import { solidGround } from './solid/solidGround';

/** Where the player's ant walks: the ground, up its plants, and the nest. */
export function playerWalk(input: ColonyLaborInput, world: LaborGraphs): PlayerWalk {
  const { ground, nest: grid } = input;
  return new PlayerWalk({
    ground: playerGround(input, world),
    plants: world.plants,
    nest: new NestWalk(grid, world.nest, shaft().z),
    entrance: { radiusMm: PLAYER_BALANCE.entranceMm },
    doors: input.doors ?? new NestDoors(WORKS_BALANCE.secondEntrance, ground.blueprint.entrance),
    climbMm: PLAYER_BALANCE.climbMm,
    stepOffMm: PLAYER_BALANCE.stepOffMm,
  });
}

/** The fine forest and the 20 m one round it, as one ground. */
function playerGround({ ground }: ColonyLaborInput, { surface, far }: LaborGraphs): PlayerGround {
  const { plants, stones } = ground.blueprint;
  const climbed = new Set(
    [...plants, ...stones, ...(ground.forest?.stones ?? [])].map(({ x, z }) => `${x} ${z}`),
  );
  const inner = ground.obstacles.filter(({ x, z }) => !climbed.has(`${x} ${z}`));
  const { outer } = ground;
  const beyond = outer && far ? { region: far.region, cells: far.nav, ...halves(outer) } : null;
  return new PlayerGround({
    surface,
    halfMm: ground.halfMm,
    obstacles: roomy(outer ? [...inner, ...forestObstacles(outer)] : inner),
    clearanceMm: PLAYER_BALANCE.stemRoomMm,
    things: solidGround(ground),
    far: beyond,
  });
}

/** Clear of the big things she keeps far enough for her head, not only for her middle. */
function roomy(obstacles: readonly GroundObstacle[]): GroundObstacle[] {
  const more = PLAYER_BALANCE.roomMm - PLAYER_BALANCE.stemRoomMm;
  return obstacles.map(({ x, z, radius }) => ({ x, z, radius: radius + more }));
}

const halves = ({ halfMm, innerHalfMm }: { halfMm: number; innerHalfMm: number }) => ({
  halfMm,
  innerHalfMm,
});

/** What she does at the player's key (M9-04), with the colony's own hands on the world. */
export function playerWork(
  { zones, nest }: ColonyLaborInput,
  { plants }: LaborGraphs,
  shared: Pick<PlayerWorkParts, 'planner' | 'ops'>,
): PlayerWork {
  const { voxelMm } = nest;
  return new PlayerWork({ ...shared, balance: PLAYER_BALANCE.work, plants, zones, voxelMm });
}

/** Her fights (M9-06): `HuntSystem` decides them by the squads' own rules. */
export function playerFight(): PlayerFight {
  return new PlayerFight({
    balance: PLAYER_BALANCE.fight,
    radii: PREY_BALANCE.bodyRadiusMm,
    squadRadiusMm: DIRECTIVES_BALANCE.squads.radiusMm,
    soldier: SOLDIER_BALANCE.fight,
  });
}

/** The scent she lays on her way home (M9-05), by the colony's own rules for trails. */
export function playerTrail({ ground }: ColonyLaborInput, { surface }: LaborGraphs): PlayerTrail {
  const { spacingMm, most } = DIRECTIVES_BALANCE.trails;
  const { entrance } = ground.blueprint;
  const shape = { spacingMm, lengthMm: PLAYER_BALANCE.trailMm };
  return new PlayerTrail({ shape, most, entrance, cells: surface });
}

/** What the port answers of her: how she walks, and what she smells. */
export function playerAnswers(
  state: SimState,
  labor: ColonyLabor,
  ground: GardenGround,
  aphidSeats: readonly Float32Array[],
): PlayerAnswers {
  const { x, z } = shaft();
  const top = NEST_SLICE.depthVoxels * NEST_SLICE.voxelMm;
  const { entrance } = ground.blueprint;
  const player = new PlayerAnswer(labor, state);
  const reach = HUD_BALANCE.smells;
  const smells = new SmellAnswers({ reach, entrance, shaft: [x, top, z], aphidSeats });
  return { info: () => player.info(), smells: () => smells.info(state) };
}

/** The entrance shaft's middle, in the nest's own mm. */
function shaft(): { x: number; z: number } {
  const { entranceXVoxel, thicknessVoxels, tunnelDepthVoxels, voxelMm } = NEST_SLICE;
  const z = (thicknessVoxels - tunnelDepthVoxels / 2) * voxelMm;
  return { x: (entranceXVoxel + 0.5) * voxelMm, z };
}
