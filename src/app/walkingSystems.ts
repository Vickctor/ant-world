import { LABOR_BALANCE } from '@content/balance/labor';
import { PLAYER_BALANCE } from '@content/balance/player';
import { WEATHER_BALANCE } from '@content/balance/weather';
import type { AgentLabor } from '@domain/labor/AgentLabor';
import type { BrainContext } from '@domain/labor/brain/BrainContext';
import type { DemandPlanner } from '@domain/labor/DemandPlanner';
import { NpcSystem } from '@domain/labor/LaborSystems';
import type { LaborGraphs } from '@domain/labor/places/laborGraphs';
import { Shelter } from '@domain/labor/Shelter';
import type { WorldOps } from '@domain/labor/WorldOps';
import type { DirectiveLens } from '@domain/notes/DirectiveLens';
import { PlayerMotion } from '@domain/player/PlayerMotion';
import type { PlayerWalk } from '@domain/player/PlayerWalk';
import type { SimSystem } from '@domain/sim/SimSystem';
import type { ColonyLaborInput } from './colonyWork';
import { playerFight, playerTrail, playerWalk, playerWork } from './playerParts';

/**
 * What walks the ants: the player's own every base step (M9-02), the colony's every NPC period,
 * with what keeps them in, their pace and the notes' shifts. Both read the same pace.
 */
export function walkingSystems(
  input: ColonyLaborInput,
  live: AgentLabor,
  directives: DirectiveLens,
  world: LaborGraphs,
  work: { readonly planner: DemandPlanner; readonly ops: WorldOps },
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
  const own = [motion, playerFight(), playerWork(input, world, work), playerTrail(input, world)];
  return { walk, systems: [...own, npc] };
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
    season: null,
  };
}
