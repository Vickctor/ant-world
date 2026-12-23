import type { EventSink } from '../core/DomainEvent';
import { carriedFood } from '../labor/AntAgents';
import { type TrailCells, trailUnder } from '../labor/brain/TrailWalk';
import type { ColonyLabor } from '../labor/ColonyLabor';
import { trailKnowledge } from '../projects/upgradeEffects';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { NPC_PERIOD_MS } from '../sim/timing';
import type { Trails } from '../trail/Trails';
import { type TrailShape, trailPath } from '../trail/trailPath';
import { REGION_NEST, REGION_SURFACE } from '../world/Region';
import type { PlayerAnt } from './PlayerAnt';

export interface PlayerTrailParts {
  /** The shape of the trails; the player's may be longer than the drawn ones, she walked it. */
  readonly shape: TrailShape;
  /** The most trails at a time. */
  readonly most: number;
  readonly entrance: { readonly x: number; readonly z: number };
  readonly cells: TrailCells;
}

/**
 * The scent the player's ant lays on her way home (M9-05, ADR-0124): with food, from where the
 * player says so to the entrance. There it becomes one of the colony's pheromone trails (MS-06),
 * as strong as one ant lays it, and the others follow. On any trail she is faster, and with food
 * she strengthens it, like everyone. Only in the middle forest, where the trails run.
 */
export class PlayerTrail implements SimSystem {
  readonly id = 'playerTrail';
  readonly periodMs = NPC_PERIOD_MS;
  readonly #parts: PlayerTrailParts;
  /** Where she has laid it so far: x, z, x, z … (mm). */
  readonly #points: number[] = [];

  constructor(parts: PlayerTrailParts) {
    this.#parts = parts;
  }

  update({ state, events, dtSim }: SystemContext): void {
    const { labor, trails } = state;
    const player = labor?.player;
    if (!labor || !trails || !player || player.id === null || !player.held) return;
    const i = labor.agents.indexOf(player.id);
    if (i < 0) return;
    this.#walkOn(state, labor, trails, i, dtSim);
    const asked = player.trailAsked;
    player.trailAsked = false;
    if (player.trail === 'laying') this.#goOn(labor, trails, i, asked, events);
    else this.#offer(labor, trails, i, asked);
  }

  /** Home it becomes a trail; on the key she gives it up. */
  #goOn(labor: ColonyLabor, trails: Trails, i: number, asked: boolean, events: EventSink): void {
    const region = labor.moves.region[i];
    if (region === REGION_NEST) {
      const slot = trails.freeSlot(this.#parts.most);
      if (slot !== null && this.#lay(trails, slot)) events.emit({ type: 'TrailLaid', slot });
    }
    if (region === REGION_NEST || asked) this.#stop(labor.player);
    else if (region === REGION_SURFACE) this.#drip(labor.player);
  }

  /** Whether she could begin one here, and on the key she does. */
  #offer(labor: ColonyLabor, trails: Trails, i: number, asked: boolean): void {
    const { player } = labor;
    const free = trails.freeSlot(this.#parts.most) !== null;
    player.trail = this.#mayBegin(labor, i) ? (free ? 'ready' : 'full') : 'none';
    if (!asked || player.trail !== 'ready') return;
    player.trail = 'laying';
    this.#points.length = 0;
    this.#drip(player);
  }

  /** Food in her jaws or crop, on the ground, and the nest far enough for a trail. */
  #mayBegin({ agents, moves, player }: ColonyLabor, i: number): boolean {
    if (moves.region[i] !== REGION_SURFACE || !loaded(agents, i)) return false;
    const { entrance, shape } = this.#parts;
    const [x = 0, , z = 0] = player.now;
    return Math.hypot(x - entrance.x, z - entrance.z) > shape.lengthMm[0];
  }

  #stop(player: PlayerAnt): void {
    player.trail = 'none';
    this.#points.length = 0;
    player.dripped = this.#points;
  }

  /** A drop every spacing; its beginning fades when it grows too long. */
  #drip(player: PlayerAnt): void {
    const { spacingMm, lengthMm } = this.#parts.shape;
    const points = this.#points;
    const [x = 0, , z = 0] = player.now;
    const dx = x - (points[points.length - 2] ?? Number.POSITIVE_INFINITY);
    const dz = z - (points[points.length - 1] ?? 0);
    if (Math.hypot(dx, dz) < spacingMm) return;
    points.push(x, z);
    if (points.length / 2 > lengthMm[1] / spacingMm) points.splice(0, 2);
    player.dripped = points;
  }

  /** The way she came, from the entrance to where she began. */
  #lay(trails: Trails, slot: number): boolean {
    const back: number[] = [];
    for (let k = this.#points.length - 2; k >= 0; k -= 2) {
      back.push(this.#points[k] ?? 0, this.#points[k + 1] ?? 0);
    }
    const path = trailPath(this.#parts.entrance, back, this.#parts.shape);
    if (path) trails.lay(slot, path);
    return path !== null;
  }

  /** The trail under her feet: her pace on it, and what she adds to it. */
  #walkOn(state: SimState, labor: ColonyLabor, trails: Trails, i: number, ms: number): void {
    const { player, moves, agents } = labor;
    const trail = trailUnder(i, moves, this.#parts.cells, trails);
    // Swift legs are hers too (M5-04b).
    const walk = state.colony?.projects.skills.walk ?? 1;
    player.boost = walk * (trail ? trail.boost(trailKnowledge(state.colony?.projects)) : 1);
    if (trail && player.walking && loaded(agents, i)) trail.tread((player.mmPerS * ms) / 1_000);
  }
}

function loaded(agents: ColonyLabor['agents'], i: number): boolean {
  return carriedFood(agents.carryKind[i] ?? 0) !== null && agents.carriedMg(i) > 0;
}
