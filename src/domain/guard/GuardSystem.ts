import type { Population } from '../colony/Population';
import type { Shelter } from '../labor/Shelter';
import { SHARE_INDEX, SHARE_KINDS } from '../labor/WorkKind';
import type { Prey } from '../prey/Prey';
import type { SimState } from '../sim/SimState';
import type { SimSystem, SystemContext } from '../sim/SimSystem';
import { ECONOMY_PERIOD_MS } from '../sim/timing';
import type { SquadRecruits } from '../squad/SquadRecruits';
import type { Guards } from './Guards';
import { ENTRANCE_POST, type Post } from './Post';

export interface GuardParts {
  readonly recruits: SquadRecruits;
  readonly shelter: Shelter;
  readonly entrance: { readonly x: number; readonly z: number };
  /** A time step longer than this is an absence's (ms). */
  readonly awayStepMs: number;
}

/**
 * Keeps the guard posts (MS-10, ADR-0071). As many guards as the player's split says, shared
 * evenly among the posts marked, or all at the entrance while none is. A post with enough of
 * them goes for a spider that comes near; a weaker one sends word home. Runs before the hunts
 * and the work, which read the posts; while the player is away it only keeps them manned.
 */
export class GuardSystem implements SimSystem {
  readonly id = 'guards';
  readonly periodMs = ECONOMY_PERIOD_MS;
  readonly #parts: GuardParts;
  readonly #quotas = new Int32Array(SHARE_KINDS.length);
  readonly #at = new Float32Array(3);

  constructor(parts: GuardParts) {
    this.#parts = parts;
  }

  update(context: SystemContext): void {
    const { state } = context;
    const { squads, colony, shares } = state;
    const guards = squads?.guards;
    if (!squads || !guards || !colony || !shares) return;
    shares.quotas(colony.population.countBy('worker'), this.#quotas);
    const wanted = this.#quotas[SHARE_INDEX.guard] ?? 0;
    if (wanted === 0 && guards.size === 0 && guards.posts.length === 0) return;
    guards.keep((ant) => colony.population.byId(ant) !== null);
    this.#entrancePost(guards, wanted);
    guards.comeBack((ant) => squads.player(ant) !== null);
    this.#man(state, guards, wanted, colony.population);
    this.#share(guards);
    guards.weigh(colony.population);
    if (context.dtSim <= this.#parts.awayStepMs) this.#watchFor(context, guards);
  }

  /** The entrance is guarded while no other post is marked. */
  #entrancePost(guards: Guards, wanted: number): void {
    const { x, z } = this.#parts.entrance;
    const there = guards.bySlot(ENTRANCE_POST) !== null;
    const needed = !guards.marked && wanted > 0;
    if (needed && !there) guards.mark(ENTRANCE_POST, x, z);
    if (!needed && there) this.#rehouse(guards, guards.remove(ENTRANCE_POST));
  }

  /** Takes free ants on as guards, or lets some go, to the number `wanted`. */
  #man(state: SimState, guards: Guards, wanted: number, population: Population): void {
    const missing = wanted - guards.size;
    if (missing === 0) this.#relieve(state, guards, population);
    if (missing > 0) this.#rehouse(guards, this.#parts.recruits.pickAny(state, missing));
    for (let over = -missing; over > 0; over--) {
      const post = guards.largest();
      const ant = lastWorker(post, population) ?? lastOf(post) ?? guards.lastCalled();
      if (ant === null) return;
      guards.drop(ant);
    }
  }

  /** A free soldier takes a worker's place at a post that is not fighting (M8-01b). */
  #relieve(state: SimState, guards: Guards, population: Population): void {
    const soldier = population.soldiers > 0 ? this.#parts.recruits.freeSoldier(state) : null;
    if (soldier === null) return;
    for (const post of guards.posts) {
      const worker = post.watch.order.prey === null ? lastWorker(post, population) : null;
      if (worker === null) continue;
      guards.drop(worker);
      guards.post(soldier, post);
      return;
    }
  }

  /** Moves guards from the fullest post to the emptiest until they are even. */
  #share(guards: Guards): void {
    for (let moves = guards.size; moves > 0; moves--) {
      const from = guards.largest();
      const to = guards.smallest();
      if (!from || !to || guards.belonging(from) - guards.belonging(to) < 2) return;
      const ant = lastOf(from);
      if (ant === null) return;
      guards.post(ant, to);
    }
  }

  #rehouse(guards: Guards, ants: readonly number[]): void {
    for (const ant of ants) {
      const post = guards.smallest();
      if (post) guards.post(ant, post);
    }
  }

  /** Each post looks out for the spider. */
  #watchFor(context: SystemContext, guards: Guards): void {
    const { prey: herd } = context.state;
    for (const prey of herd?.items ?? []) {
      if (prey.kind !== 'spider') continue;
      herd?.spot(prey, this.#at);
      const [x = 0, z = 0] = this.#at;
      for (const post of guards.posts) this.#meet(context, guards, post, prey, x, z);
    }
  }

  /** The spider is at (x, z): `post` goes for it, lets it go, or sends word of it. */
  #meet(
    { state, events }: SystemContext,
    { rules: { alertMm, leashMm }, strongAt }: Guards,
    post: Post,
    prey: Prey,
    x: number,
    z: number,
  ): void {
    const out = !this.#parts.shelter.keepsIn(state);
    const away = Math.hypot(post.x - x, post.z - z);
    const guards = post.watch.size;
    if (post.watch.order.prey === prey.id) {
      if (!out || (away > leashMm && !prey.held)) post.standDown();
      return;
    }
    if (!out || away > alertMm || guards === 0 || prey.bolting) return;
    if (post.strength >= strongAt && post.gaveUp !== prey.id) post.engage(prey.id, x, z);
    else if (tells(post, prey)) events.emit({ type: 'GuardsWarned', slot: post.slot, guards });
  }
}

/** Whether `post` has not sent word about this spider yet; it has from now on. */
function tells(post: Post, prey: Prey): boolean {
  if (post.told === prey.id || post.gaveUp === prey.id) return false;
  post.told = prey.id;
  return true;
}

/** The last guard of `post` who is no soldier: the soldiers stay (M8-01b). */
function lastWorker(post: Post | null, population: Population): number | null {
  if (population.soldiers === 0) return lastOf(post);
  let last: number | null = null;
  for (const id of post?.watch.ants ?? []) if (!population.byId(id)?.soldier) last = id;
  return last;
}

function lastOf(post: Post | null): number | null {
  let last: number | null = null;
  for (const ant of post?.watch.ants ?? []) last = ant;
  return last;
}
