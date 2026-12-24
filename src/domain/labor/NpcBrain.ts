import type { Locomotion } from '../agents/Locomotion';
import type { RouteFollower } from '../agents/RouteFollower';
import type { BroodChambers } from '../colony/BroodChambers';
import type { Colony } from '../colony/Colony';
import type { Rng } from '../core/Rng';
import type { NestDoors } from '../nest/NestDoors';
import { eased } from '../projects/antSkills';
import { trailKnowledge } from '../projects/upgradeEffects';
import type { BuildSites } from '../works/BuildSite';
import type { DepotStore } from '../works/DepotStore';
import type { AphidEggMove } from '../world/AphidEggMove';
import type { AphidMove } from '../world/AphidMove';
import { REGION_NEST, type RegionId } from '../world/Region';
import {
  type AntAgents,
  carriedFood,
  carriedStage,
  STATE_IDLE,
  STATE_RESTING,
  STATE_WORKING,
  STEP_PATROL,
  STEP_WANDER,
  TASK_CLEAN,
  TASK_DIG,
  TASK_HAUL,
  TASK_NEST,
  TASK_NURSE,
  TASK_RALLY,
  TASK_SCOUT,
  TASK_SEARCH,
  TASK_TEND,
} from './AntAgents';
import type { BrainBalance, BrainContext, GroundPace } from './brain/BrainContext';
import { BrainKit } from './brain/BrainKit';
import { BroodCarrying } from './brain/BroodCarrying';
import { byStep } from './brain/byStep';
import { Cleaning } from './brain/Cleaning';
import { Delivery } from './brain/Delivery';
import { Depositing } from './brain/Depositing';
import type { DigSite } from './brain/Digging';
import type { Errand } from './brain/Errand';
import { aphidErrands, soilErrands } from './brain/errandSets';
import { Farewell } from './brain/Farewell';
import { Foraging } from './brain/Foraging';
import { Hunting } from './brain/Hunting';
import { type LaborPlaces, queenFloor, type SurfaceCells } from './brain/LaborPlaces';
import { Lounging } from './brain/Lounging';
import { Nursing } from './brain/Nursing';
import type { Pantry } from './brain/Pantry';
import { Rallying } from './brain/Rallying';
import { Scouting } from './brain/Scouting';
import type { Tending } from './brain/Tending';
import { TrailLaying } from './brain/TrailLaying';
import type { TrailCells } from './brain/TrailWalk';
import { depositRest } from './carriedRest';
import type { DemandPlanner } from './DemandPlanner';
import type { Job, JobBoard } from './JobBoard';
import {
  CHOICE_JOB,
  CHOICE_NURSE,
  CHOICE_SCOUT,
  CHOICE_SEARCH,
  type LaborAllocator,
} from './LaborAllocator';
import type { AntWhereabouts } from './laborWorld';
import type { TripStats } from './TripStats';
import type { WorldOps } from './WorldOps';

export interface NpcBrainParts {
  readonly agents: AntAgents;
  readonly moves: Locomotion;
  readonly route: RouteFollower;
  readonly allocator: LaborAllocator;
  readonly planner: DemandPlanner;
  readonly jobs: JobBoard;
  readonly trips: TripStats;
  readonly ops: WorldOps;
  readonly places: LaborPlaces;
  readonly surface: SurfaceCells & TrailCells;
  readonly balance: BrainBalance;
  readonly rng: Rng;
  /** The chambers' room for the young and for the food (M3-02c); none: no limit. */
  readonly chambers?: BroodChambers | null;
  readonly pantry?: Pantry | null;
  /** The forest's areas (M7-04): ferns and moss slow the ants; none: nothing does. */
  readonly areas?: GroundPace | null;
  /** The aphids the tenders carry to a new plant (M2-08c). */
  readonly aphidMove: AphidMove;
  /** The aphids' eggs the tenders carry to the nest and back (M10-01). */
  readonly eggMove: AphidEggMove;
  /** The front of the player's marked digging, and a pellet's volume (M3-01); null: none. */
  readonly dig?: {
    readonly site: DigSite;
    readonly pelletMm3: number;
    readonly entrance: { readonly x: number; readonly z: number };
    /** What the diggers build in the garden (M8-02); null: nothing. */
    readonly works?: BuildSites | null;
    /** The nest's ways out (M8-04); null: the entrance alone. */
    readonly doors?: NestDoors | null;
  } | null;
  /** The depots the haulers put food down in (M8-03); null: none. */
  readonly depots?: DepotStore | null;
}

/**
 * The colony's ants' minds (docs/ARCHITECTURE.md "NPC-hangyák", the `NpcBrain` strategy): a
 * four-state machine (idle, moving, working, resting) that hands each step to its task's
 * errand (`brain/`, M2-02b). An idle ant asks the allocator what to do: stay in and wander the
 * chambers, scout the garden, haul a job's food home, tend aphids, clean the nest, dig the
 * player's marks (M3-01) or nurse.
 * The ants change the world only through `WorldOps`, and keep to the player's directives
 * (M1-08). A very old ant of a game where nobody dies leaves the garden instead (M2-03).
 *
 * Every random choice draws from the game's saved `npc` stream, so a loaded game goes on
 * exactly as one that never stopped. Allocates nothing per tick.
 */
export class NpcBrain {
  readonly #kit: BrainKit;
  readonly #allocator: LaborAllocator;
  readonly #lounging: Lounging;
  readonly #scouting: Scouting;
  readonly #foraging: Foraging;
  readonly #tending: Tending;
  readonly #cleaning: Cleaning;
  readonly #soil: ReturnType<typeof soilErrands>;
  readonly #nursing: Nursing;
  readonly #carrying: BroodCarrying;
  readonly #farewell: Farewell;
  readonly #rallying: Rallying;
  readonly #laying: TrailLaying;
  readonly #ops: WorldOps;
  readonly #areas: GroundPace | null;
  /** The errand that carries out each step, by `STEP_*`. */
  readonly #byStep: Errand[];
  readonly #pos = new Float32Array(3);
  readonly #where = { outside: false, x: 0, z: 0 };

  constructor(parts: NpcBrainParts) {
    const kit = new BrainKit(parts);
    const { allocator, planner, ops, trips, surface } = parts;
    this.#kit = kit;
    this.#allocator = allocator;
    this.#areas = parts.areas ?? null;
    this.#lounging = new Lounging(kit, allocator);
    const depots = parts.depots ?? null;
    this.#foraging = new Foraging({ kit, allocator, planner, ops, surface, depots });
    const aphid = aphidErrands(kit, parts);
    this.#tending = aphid.tending;
    this.#cleaning = new Cleaning({ kit, allocator, ops, trips });
    this.#soil = soilErrands(kit, parts);
    this.#carrying = new BroodCarrying(kit);
    this.#nursing = new Nursing(kit, allocator, this.#carrying);
    this.#farewell = new Farewell(kit);
    const foraging = this.#foraging;
    const hunting = new Hunting(kit, surface, kit.balance.hunt, kit.balance.preyRadiusMm);
    const { waitMs } = kit.balance.rally;
    this.#rallying = new Rallying({ kit, planner, surface, foraging, hunting, waitMs });
    this.#laying = new TrailLaying(kit, surface);
    this.#ops = ops;
    const tending = this.#tending;
    this.#scouting = new Scouting({ kit, planner, surface, foraging, tending });
    const delivery = new Delivery({ kit, ops, trips, foraging, tending });
    this.#byStep = byStep(this.#lounging, [
      this.#lounging,
      this.#scouting,
      this.#foraging,
      delivery,
      ...(depots ? [new Depositing({ kit, depots, surface, foraging })] : []),
      this.#tending,
      ...aphid.others,
      this.#cleaning,
      ...this.#soil.errands,
      this.#nursing,
      this.#carrying,
      this.#farewell,
      this.#rallying,
      hunting,
      this.#laying,
    ]);
  }

  /** Runs ant `i` for one tick; returns 1 when it walked (for its animation). */
  think(i: number, ctx: BrainContext): number {
    const agents = this.#kit.agents;
    this.#kit.route.keepOnGround(i);
    if (agents.task[i] === TASK_NEST && this.#called(i, ctx)) agents.state[i] = STATE_IDLE;
    if (this.#frightened(i, ctx)) this.#kit.abort(i);
    let walking = 0;
    const step = agents.step[i] ?? STEP_WANDER;
    switch (agents.state[i]) {
      case STATE_IDLE:
        this.#decide(i, ctx);
        break;
      case STATE_RESTING:
        if (this.#countDown(i, ctx.dtMs)) agents.state[i] = STATE_IDLE;
        break;
      case STATE_WORKING:
        this.#errand(step).face(i, step, ctx);
        if (this.#countDown(i, ctx.dtMs)) this.#errand(step).finish(i, step, ctx);
        break;
      default:
        walking = this.#walk(i, step, ctx);
    }
    const working = agents.state[i] === STATE_WORKING;
    this.#kit.moves.orient(i, ctx.dtMs / 1_000, walking === 1 || working);
    return walking;
  }

  /**
   * The player changed the garden's marks (M1-08): a scout bound for a waypoint now in an
   * avoid mark picks another. Ants bound for food or aphids in one give up on their next step.
   */
  marksChanged(ctx: BrainContext): void {
    this.#scouting.marksChanged(ctx);
  }

  /** Puts a new ant to rest where it stands; it decides on its first tick. */
  start(i: number): void {
    const agents = this.#kit.agents;
    agents.task[i] = TASK_NEST;
    agents.step[i] = STEP_WANDER;
    agents.state[i] = STATE_IDLE;
    agents.timerMs[i] = 0;
  }

  /** Ant `i` lets go of what it does, but keeps its load: the player walks it (M9-02). */
  standBy(i: number): void {
    const { agents, moves } = this.#kit;
    this.#kit.leaveJob(i);
    if (carriedStage(agents.carryKind[i] ?? 0) >= 0) agents.dropLoad(i);
    this.start(i);
    moves.clearTarget(i);
  }

  /**
   * Ant `i` is gone (M2-03): it gives back its place on its job; the waste or the body it
   * carried lies in the nest again, its bite is lost with it. Its slot can be freed then.
   */
  release(i: number): void {
    const kit = this.#kit;
    const agents = kit.agents;
    kit.leaveJob(i);
    depositRest(this.#ops, agents, i);
    agents.dropLoad(i);
    kit.moves.clearTarget(i);
  }

  /** Tells the brood how many nurses work and how many it wants (M2-02); after every tick. */
  census(colony: Colony): void {
    this.#nursing.census(colony);
  }

  /** The player's new order stirs an ant resting in the nest at once (MS-05b, MS-06). */
  #called(i: number, ctx: BrainContext): boolean {
    return this.#rallying.called(i, ctx) || this.#laying.called(i, ctx);
  }

  /** Hurt or frightened while at the colony's work (MS-11): it drops it and goes home. */
  #frightened(i: number, { squads }: BrainContext): boolean {
    if (!squads || squads.resting === 0) return false;
    const { agents } = this.#kit;
    const busy = (agents.job[i] ?? -1) >= 0 || agents.step[i] === STEP_PATROL;
    return busy && agents.state[i] !== STATE_IDLE && squads.isHurt(agents.ids[i] ?? 0);
  }

  #decide(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    if (agents.caste(i) === 'queen') {
      kit.wander(i, queenFloor(kit.places, ctx.colony.winterHome));
      return;
    }
    // The player left it with a load (M9-02), or the game was loaded then: home with it.
    if (agents.carriedMg(i) > 0) {
      kit.abort(i);
      return;
    }
    // Its time has come where nobody dies (M2-03): it leaves, once the weather lets it out.
    if (agents.ants[i]?.leaving && this.#farewell.setOut(i, ctx)) return;
    if (this.#rallying.called(i, ctx) && this.#rallying.setOut(i, ctx)) return;
    if (this.#laying.setOut(i, ctx)) return;
    const where = this.#whereabouts(i);
    if (this.#rescues(i, ctx, where.outside)) return;
    this.#follow(
      i,
      this.#allocator.choose(agents, i, where, ctx.colony, kit.jobs, ctx, ctx.bioMs),
      ctx,
    );
  }

  /** Ant `i` acts on what the allocator chose for it. */
  #follow(i: number, choice: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    const job = this.#allocator.chosen;
    if (choice === CHOICE_JOB && job) {
      this.#takeJob(i, job, ctx);
    } else if (choice === CHOICE_NURSE && this.#nursing.start(i, ctx)) {
      agents.task[i] = TASK_NURSE;
    } else if (choice === CHOICE_SCOUT || choice === CHOICE_SEARCH) {
      agents.task[i] = choice === CHOICE_SCOUT ? TASK_SCOUT : TASK_SEARCH;
      this.#scouting.start(i, ctx);
    } else {
      agents.task[i] = TASK_NEST;
      if (!this.#lounging.stays(i, ctx)) kit.wander(i, this.#lounge(ctx));
    }
  }

  /** Where the workers with nothing to do stroll: in winter, the colony's chamber (M4-02b). */
  #lounge({ colony }: BrainContext): readonly number[] {
    const places = this.#kit.places;
    const floor = colony.winterZone < 0 ? null : places.chambers?.[colony.winterZone];
    return floor && floor.length > 0 ? floor : places.home;
  }

  /** The young rescued (MS-07b): every worker in the nest carries them before its own work. */
  #rescues(i: number, ctx: BrainContext, outside: boolean): boolean {
    if (!ctx.rescuing || outside || !this.#carrying.tryStart(i, ctx)) return false;
    this.#kit.agents.task[i] = TASK_NURSE;
    return true;
  }

  /** Ant `i` takes a place on `job` and sets off on its errand. */
  #takeJob(i: number, job: Job, ctx: BrainContext): void {
    const kit = this.#kit;
    const agents = kit.agents;
    agents.job[i] = job.id;
    agents.item[i] = job.target;
    agents.tripStart[i] = ctx.simMs;
    if (job.kind === 'tendAphids') {
      agents.task[i] = TASK_TEND;
      this.#tending.setOut(i, ctx);
    } else if (job.kind === 'cleanNest') {
      agents.task[i] = TASK_CLEAN;
      this.#cleaning.goToWaste(i, ctx);
    } else if (job.kind === 'dig' || job.kind === 'build') {
      agents.task[i] = TASK_DIG;
      const { digging, building } = this.#soil;
      if (!(job.kind === 'dig' ? digging?.goToFront(i) : building?.setOut(i))) kit.abort(i);
    } else {
      agents.task[i] = TASK_HAUL;
      this.#foraging.goToFood(i, ctx);
    }
  }

  /**
   * One tick on the way: the carried load slows it down, and so do hunger and thirst (M2-03)
   * and, outside, snow (M4-01b), ferns and moss (M7-04); a pheromone trail speeds it up, and food carried along one
   * strengthens it (MS-06).
   */
  #walk(i: number, step: number, ctx: BrainContext): number {
    const { agents, moves } = this.#kit;
    const loaded = (agents.carryKind[i] ?? 0) !== 0 || agents.carriedMg(i) > 0;
    const outside = (moves.region[i] as RegionId) !== REGION_NEST;
    const { projects } = ctx.colony;
    const { walk, loaded: neck } = projects.skills;
    const speed = walk * (moves.speed[i] ?? 0) * (outside ? this.#outdoorPace(i, ctx) : ctx.pace);
    const factor = loaded ? this.#kit.balance.carry.speedFactor * neck : 1;
    const trail = this.#laying.under(i, ctx.trails);
    const boost = trail ? trail.boost(trailKnowledge(projects)) : 1;
    const hurried = agents.task[i] === TASK_RALLY || (ctx.alarmed && outside);
    const budget = speed * factor * boost * (hurried ? ctx.hurry : 1) * (ctx.dtMs / 1_000);
    const walked = this.#errand(step).walk(i, step, budget, ctx);
    if (trail && walked && carriedFood(agents.carryKind[i] ?? 0)) trail.tread(budget);
    return walked;
  }

  #outdoorPace(i: number, { outdoorPace, colony }: BrainContext): number {
    if (!this.#areas) return outdoorPace;
    this.#kit.moves.position(i, this.#pos, 0);
    const ground = this.#areas.paceAt(this.#pos[0] ?? 0, this.#pos[2] ?? 0);
    return outdoorPace * eased(ground, colony.projects.skills.rough);
  }

  #errand(step: number): Errand {
    return this.#byStep[step] ?? this.#lounging;
  }

  #countDown(i: number, dtMs: number): boolean {
    const agents = this.#kit.agents;
    const left = (agents.timerMs[i] ?? 0) - dtMs;
    agents.timerMs[i] = Math.max(0, left);
    return left <= 0;
  }

  #whereabouts(i: number): AntWhereabouts {
    const where = this.#where;
    const moves = this.#kit.moves;
    where.outside = (moves.region[i] as RegionId) !== REGION_NEST;
    moves.position(i, this.#pos, 0);
    where.x = this.#pos[0] ?? 0;
    where.z = this.#pos[2] ?? 0;
    return where;
  }
}
