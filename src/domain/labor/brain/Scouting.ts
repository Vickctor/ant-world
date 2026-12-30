import { ROUTE_ARRIVED, ROUTE_BLOCKED } from '../../agents/RouteFollower';
import { ANCHOR_FLOATS } from '../../nav/NavGraph';
import { scoutReachGainMm } from '../../projects/upgradeEffects';
import { type FoodItem, isMaterialKind } from '../../world/FoodItem';
import type { MarkRegistry } from '../../world/MarkRegistry';
import { inFar, REGION_SURFACE } from '../../world/Region';
import { STATE_MOVING, STEP_PATROL, TASK_SEARCH, TASK_TEND } from '../AntAgents';
import type { DemandPlanner } from '../DemandPlanner';
import type { BrainBalance, BrainContext } from './BrainContext';
import type { BrainKit } from './BrainKit';
import type { Errand } from './Errand';
import type { Foraging } from './Foraging';
import type { NearGround, SurfaceCells } from './LaborPlaces';
import type { Tending } from './Tending';

/**
 * Scouting the garden (M1-06): a patrol of a few waypoints, the first in a gather mark if
 * there are any (M1-08), none in an avoid mark. A gatherer with nothing to do looks in the same
 * way, but only near the nest (MS-04) and in the player's gather marks, wherever they are. A
 * scout that comes near food or aphids nobody knows of yet takes a sample home; there it posts
 * the job (recruitment).
 */
export class Scouting implements Errand {
  readonly steps = [STEP_PATROL] as const;
  readonly #kit: BrainKit;
  readonly #planner: DemandPlanner;
  readonly #surface: SurfaceCells;
  readonly #foraging: Foraging;
  readonly #tending: Tending;
  readonly #pos = new Float32Array(3);
  readonly #anchor = new Float32Array(ANCHOR_FLOATS);

  constructor(parts: {
    readonly kit: BrainKit;
    readonly planner: DemandPlanner;
    readonly surface: SurfaceCells;
    readonly foraging: Foraging;
    readonly tending: Tending;
  }) {
    this.#kit = parts.kit;
    this.#planner = parts.planner;
    this.#surface = parts.surface;
    this.#foraging = parts.foraging;
    this.#tending = parts.tending;
  }

  /** Sets off on a patrol of a few waypoints. */
  start(i: number, ctx: BrainContext): void {
    const kit = this.#kit;
    const [least, most] = kit.balance.scout.patrolWaypoints;
    kit.agents.patrolLeft[i] = least + kit.rng.int(most - least + 1);
    this.#patrolOn(i, ctx, true);
  }

  /**
   * The player changed the garden's marks (M1-08): a scout bound for a waypoint now in an
   * avoid mark picks another.
   */
  marksChanged(ctx: BrainContext): void {
    const marks = ctx.marks;
    if (!marks || marks.count('avoid') === 0) return;
    const { agents, route } = this.#kit;
    for (let i = 0; i < agents.count; i++) {
      if (agents.step[i] !== STEP_PATROL || agents.state[i] !== STATE_MOVING) continue;
      if (route.goalRegion[i] !== REGION_SURFACE) continue;
      if (this.#avoided(route.goalCell[i] ?? 0, marks)) this.#patrolOn(i, ctx, false);
    }
  }

  walk(i: number, step: number, budget: number, ctx: BrainContext): number {
    const kit = this.#kit;
    if (ctx.sheltering) {
      kit.goHome(i);
      return 0;
    }
    const status = kit.walkRoute(i, budget, ctx);
    const walked = kit.walked;
    if (this.#looksAround(kit.moves.region[i] ?? -1) && this.#look(i, ctx)) return walked;
    if (status === ROUTE_ARRIVED) this.arrive(i, step, ctx);
    else if (status === ROUTE_BLOCKED) this.blocked(i, step, ctx);
    return walked;
  }

  /** Whether a scout in region `region` looks round: on the ground, near or far (M7-02c2b). */
  #looksAround(region: number): boolean {
    return region === REGION_SURFACE || inFar(region, this.#kit.places.far?.region ?? -1);
  }

  /** At a waypoint: on to the next, or home after the last. */
  arrive(i: number, _step: number, ctx: BrainContext): void {
    const agents = this.#kit.agents;
    const left = (agents.patrolLeft[i] ?? 1) - 1;
    agents.patrolLeft[i] = Math.max(0, left);
    if (left > 0) this.#patrolOn(i, ctx, false);
    else this.#kit.goHome(i);
  }

  /** No way to the waypoint: it tries another. */
  blocked(i: number, _step: number, ctx: BrainContext): void {
    this.#patrolOn(i, ctx, false);
  }

  face(): void {}

  finish(): void {}

  /**
   * Off to the next waypoint: the first of a patrol in a gather mark, if there are any;
   * otherwise one of the garden's, drawn again while it lies in an avoid mark.
   */
  #patrolOn(i: number, ctx: BrainContext, first: boolean): void {
    const kit = this.#kit;
    const marks = ctx.marks;
    const near = this.#nearOf(i, ctx);
    const cells = near?.cells.length ? near.cells : kit.places.patrol;
    // The player's gather mark draws the searching gatherers too, however far it is.
    if (first && marks && this.#toGatherPlace(i, marks)) return;
    if (near === null && this.#outFar(i, ctx)) return;
    kit.goTo(i, STEP_PATROL, REGION_SURFACE, this.#drawn(cells, marks));
  }

  /** One of `cells`, drawn again while it lies in an avoid mark. */
  #drawn(cells: readonly number[], marks: MarkRegistry | null): number {
    const kit = this.#kit;
    let cell = kit.pick(cells);
    for (let k = 0; marks && k < kit.balance.scout.avoidRedraws; k++) {
      if (!this.#avoided(cell, marks)) break;
      cell = kit.pick(cells);
    }
    return cell;
  }

  /**
   * Now and then (`farShare`) a scout's waypoint anywhere within its reach of the entrance
   * (M7-02c2): out in the 20 m forest too. Nearer ground is drawn more often. False when there is no forest beyond the
   * fine one, or no free cell was met: then it keeps to its ring.
   */
  #outFar(i: number, ctx: BrainContext): boolean {
    const kit = this.#kit;
    const far = kit.places.far;
    const near = kit.places.near;
    const share = kit.balance.scout.farShare * ctx.colony.projects.skills.farOut;
    if (!far || !near || kit.rng.float() >= share) return false;
    const reach = scoutReachMm(ctx.colony.workers, kit.balance.scout.reach, ctx.colony.projects);
    for (let k = 0; k < kit.balance.scout.farTries; k++) {
      const angle = kit.rng.float() * 2 * Math.PI;
      const r = reach * kit.rng.float();
      const x = near.x + Math.cos(angle) * r;
      const z = near.z + Math.sin(angle) * r;
      if (this.#goNear(i, x, z, FINE_SEARCH, ctx.marks)) return true;
    }
    return false;
  }

  /**
   * The ground ant `i` keeps to: near the nest for a searching gatherer (farther with wider
   * scouting, M5-04), null for a scout.
   */
  #nearOf(i: number, ctx: BrainContext): NearGround | null {
    const { agents, places } = this.#kit;
    if (agents.task[i] !== TASK_SEARCH) return null;
    const level = ctx.colony.projects.level('widerScouting');
    return (level > 0 ? places.wider?.[level - 1] : undefined) ?? places.near ?? null;
  }

  /** Whether garden cell `cell` lies in an avoid mark. */
  #avoided(cell: number, marks: MarkRegistry): boolean {
    this.#surface.anchor(cell, this.#anchor, 0);
    return marks.covers('avoid', this.#anchor[0] ?? 0, this.#anchor[2] ?? 0);
  }

  /**
   * Off to a random point in one of the places to gather, the chosen foraging area too (MJ-01),
   * in the 20 m forest where it lies there; false without one, or when it is to be avoided.
   */
  #toGatherPlace(i: number, marks: MarkRegistry): boolean {
    const count = marks.gatherPlaces;
    if (count === 0) return false;
    const { rng, balance } = this.#kit;
    const place = marks.gatherPlace(rng.int(count));
    if (!place) return false;
    const angle = rng.float() * 2 * Math.PI;
    const r = place.radiusMm * balance.scout.markSpread * Math.sqrt(rng.float());
    const x = place.x + Math.cos(angle) * r;
    const z = place.z + Math.sin(angle) * r;
    return this.#goNear(i, x, z, Math.ceil(place.radiusMm / this.#surface.cellMm), marks);
  }

  /** Off to the free ground nearest (x, z), `reach` fine cells away at most; false without. */
  #goNear(i: number, x: number, z: number, reach: number, marks: MarkRegistry | null): boolean {
    const kit = this.#kit;
    const far = kit.places.far;
    const inner = !far || Math.max(Math.abs(x), Math.abs(z)) < far.innerHalfMm;
    const cell = inner
      ? this.#surface.nearestWalkable(x, z, reach)
      : far.cells.nearestWalkable(x, z, COARSE_SEARCH);
    if (cell < 0 || (inner && marks && this.#avoided(cell, marks))) return false;
    kit.goTo(i, STEP_PATROL, inner ? REGION_SURFACE : far.region, cell);
    return true;
  }

  /**
   * A scout on patrol notices food, or a plant's aphids, nobody knows of yet; true when it
   * turned to them.
   */
  #look(i: number, ctx: BrainContext): boolean {
    this.#kit.moves.position(i, this.#pos, 0);
    const x = this.#pos[0] ?? 0;
    const z = this.#pos[2] ?? 0;
    const near = this.#nearOf(i, ctx);
    const found = this.#unknownFood(x, z, near, ctx);
    const agents = this.#kit.agents;
    if (found) {
      agents.item[i] = found.id;
      agents.tripStart[i] = ctx.simMs;
      this.#foraging.goToFood(i, ctx);
      return true;
    }
    const plant = this.#unknownAphids(x, z, near, ctx);
    if (plant < 0) return false;
    // Up to the aphids, to bring home the news with a crop of their honeydew.
    agents.task[i] = TASK_TEND;
    agents.job[i] = -1;
    agents.item[i] = plant;
    agents.tripStart[i] = ctx.simMs;
    this.#tending.goToAphids(i, ctx);
    return true;
  }

  /** The nearest food within sight of (x, z) that nobody fetches and no mark keeps away. */
  #unknownFood(x: number, z: number, near: NearGround | null, ctx: BrainContext): FoodItem | null {
    let found: FoodItem | null = null;
    let nearest = Number.POSITIVE_INFINITY;
    const detectMm = this.#kit.balance.scout.detectMm * ctx.colony.projects.skills.sight;
    for (const item of ctx.food.items) {
      if (item.spoiled || item.eaten || this.#kit.jobs.find('haul', item.id)) continue;
      // A rare material is only fetched by a squad (M5-05a).
      if (isMaterialKind(item.kind)) continue;
      if (!searched(near, item.x, item.z, ctx.marks)) continue;
      if (ctx.marks?.covers('avoid', item.x, item.z)) continue;
      const distance = Math.hypot(item.x - x, item.z - z) - this.#planner.radiusOf(item);
      if (distance <= detectMm && distance < nearest) {
        found = item;
        nearest = distance;
      }
    }
    return found;
  }

  /** A plant within sight of (x, z) whose aphids nobody knows of or brings news of yet. */
  #unknownAphids(x: number, z: number, near: NearGround | null, ctx: BrainContext): number {
    const { places, agents, balance } = this.#kit;
    const plants = places.plants;
    const detectMm = balance.scout.detectMm * ctx.colony.projects.skills.sight;
    for (let p = 0; p < plants.length; p++) {
      const plant = plants[p];
      const herd = ctx.aphids?.byPlant(p);
      if (!plant || !herd || herd.known || ctx.marks?.covers('avoid', plant.x, plant.z)) continue;
      if (!searched(near, plant.x, plant.z, ctx.marks)) continue;
      if (Math.hypot(plant.x - x, plant.z - z) - plant.reachMm > detectMm) continue;
      // One scout brings the news; the others go on looking for food.
      if (agents.findersAt(p) > 0) continue;
      return p;
    }
    return -1;
  }
}

/** How far round a far waypoint a free cell is looked for: fine cells, coarse cells. */
const FINE_SEARCH = 6;
const COARSE_SEARCH = 2;

/**
 * How far from the entrance the scouts go (mm, M7-02c2): from `fewMm` with few workers to
 * `manyMm` with many, in proportion between, and wider scouting's gain on top.
 */
export function scoutReachMm(
  workers: number,
  reach: BrainBalance['scout']['reach'],
  projects: Parameters<typeof scoutReachGainMm>[0],
): number {
  const t = (workers - reach.fewWorkers) / (reach.manyWorkers - reach.fewWorkers);
  const base = reach.fewMm + Math.min(1, Math.max(0, t)) * (reach.manyMm - reach.fewMm);
  return base + scoutReachGainMm(projects);
}

/**
 * Whether (x, z) is on the ground searched: anywhere for a scout; near the nest or in a gather
 * mark for a searching gatherer.
 */
function searched(
  near: NearGround | null,
  x: number,
  z: number,
  marks: MarkRegistry | null,
): boolean {
  if (near === null || Math.hypot(x - near.x, z - near.z) <= near.radiusMm) return true;
  return marks?.covers('gather', x, z) ?? false;
}
