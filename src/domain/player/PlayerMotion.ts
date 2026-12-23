import type { ColonyLabor } from '../labor/ColonyLabor';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { BASE_STEP_MS } from '../sim/timing';
import { REGION_NEST } from '../world/Region';
import type { PlayerAnt } from './PlayerAnt';
import type { PlayerWalk } from './PlayerWalk';

/** The numbers of the player's walk (content/balance/player.ts). */
export interface PlayerPace {
  readonly runTimes: number;
  readonly backTimes: number;
  readonly easeS: number;
  /** Loaded, she walks at this share of her pace, like the others (content/balance/labor.ts). */
  readonly loadedTimes: number;
}

/** How fast the ants walk now, 0 … 1, as the crowd's own system last found it. */
export interface PaceNow {
  readonly pace: number;
  readonly outdoorPace: number;
}

/** Longer steps than this (ms) are no play: an absence is caught up. */
const LONGEST_STEP_MS = BASE_STEP_MS * 5;
/** Slower than this (mm/s) she stands. */
const STILL_MM_PER_S = 0.5;

/**
 * Walks the player's ant every base step (M9-02, ADR-0124), five times as often as the crowd
 * decides, so her eye moves smoothly. Without one it does nothing. Allocates nothing.
 */
export class PlayerMotion implements SimSystem {
  readonly id = 'player';
  readonly periodMs = BASE_STEP_MS;
  readonly #walk: PlayerWalk;
  readonly #pace: PlayerPace;
  readonly #now: PaceNow;
  /** How the ground slows her at (x, z) (ferns, moss, M7-04). */
  readonly #groundPace: (x: number, z: number) => number;
  readonly #dir = new Float32Array(3);
  #slot = -1;

  constructor(
    walk: PlayerWalk,
    pace: PlayerPace,
    now: PaceNow,
    groundPace: (x: number, z: number) => number,
  ) {
    this.#walk = walk;
    this.#pace = pace;
    this.#now = now;
    this.#groundPace = groundPace;
  }

  update({ state, dtSim }: SystemContext): void {
    const labor = state.labor;
    const id = labor?.player.id ?? null;
    if (!labor || id === null) return;
    const { player, moves } = labor;
    const i = this.#slotOf(labor, id);
    if (i < 0) player.end('died');
    else if (dtSim > LONGEST_STEP_MS) player.end('away');
    else if (state.squads?.isHurt(id)) player.end('hurt');
    else if (player.held) {
      if (player.steps === 0) player.begin(moves, i);
      else this.#step(labor, player, i, dtSim / 1_000, state.temporary?.seal.shut ?? false);
    }
  }

  #slotOf({ agents }: ColonyLabor, id: number): number {
    if (this.#slot >= agents.count || agents.ids[this.#slot] !== id)
      this.#slot = agents.indexOf(id);
    return this.#slot;
  }

  #step(labor: ColonyLabor, player: PlayerAnt, i: number, dtS: number, shut: boolean): void {
    const { moves } = labor;
    player.shift();
    const steered = player.ahead !== 0 || player.side !== 0;
    const want = steered ? this.#wanted(labor, player, i) : 0;
    player.mmPerS += (want - player.mmPerS) * Math.min(1, dtS / this.#pace.easeS);
    player.walking = player.mmPerS > STILL_MM_PER_S;
    if (steered) player.direction(player.yaw + Math.atan2(-player.side, player.ahead), this.#dir);
    const mm = player.walking ? player.mmPerS * dtS : 0;
    const from = moves.region[i] ?? 0;
    this.#walk.shut = shut;
    const region = this.#walk.step(from, player.now, this.#dir, mm);
    player.carryNorth();
    if (region !== from && (region === REGION_NEST || from === REGION_NEST)) player.arrive();
    const cell = this.#walk.cellBy(region, player.now);
    player.stand(moves, i, region, cell >= 0 ? cell : (moves.cell[i] ?? 0));
  }

  /** The pace the player wants of her (mm/s). */
  #wanted({ agents, moves }: ColonyLabor, player: PlayerAnt, i: number): number {
    const loaded = agents.carryKind[i] !== 0 || agents.carriedMg(i) > 0;
    const { runTimes, backTimes, loadedTimes } = this.#pace;
    let times = loaded ? loadedTimes : player.run ? runTimes : 1;
    if (player.ahead < 0) times *= backTimes;
    if (moves.region[i] === REGION_NEST) return (moves.speed[i] ?? 0) * this.#now.pace * times;
    const [x = 0, , z = 0] = player.now;
    return (
      (moves.speed[i] ?? 0) * this.#now.outdoorPace * this.#groundPace(x, z) * times * player.boost
    );
  }
}
