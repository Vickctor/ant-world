import { SOLDIER_BALANCE } from '@content/balance/soldiers';
import type { Population } from '../colony/Population';
import type { Hashable, StateHasher } from '../core/StateHasher';
import type { Squad } from '../squad/Squad';
import { ENTRANCE_POST, isWatch, Post, type PostData } from './Post';

/** A guard the player called into a squad, and the post it goes back to. */
export interface CalledGuard {
  readonly ant: number;
  readonly post: number;
}

/** The guard as plain data (schema 38). */
export interface GuardData {
  readonly posts: readonly PostData[];
  readonly called: readonly CalledGuard[];
}

export const NO_GUARD: GuardData = { posts: [], called: [] };

/** The guard posts' numbers (content/balance/directives.ts). */
export interface GuardRules {
  /** The most posts the player may mark. */
  readonly most: number;
  /** The circle its guards keep to (mm). */
  readonly radiusMm: number;
  /** A spider this near a post is the guards' business, and the ants there are safe (mm)… */
  readonly alertMm: number;
  /** …if at least this many stand there. */
  readonly strong: number;
  /** They do not go after it farther than this from the post (mm). */
  readonly leashMm: number;
}

/**
 * The colony's guard posts and who keeps them (MS-10, ADR-0071). The guards are named ants, as
 * the squads' are; one called into a squad keeps its place here, and comes back to its post
 * after. Asked on the tick path (`of`, `has`, `covers`); allocates nothing there.
 */
export class Guards implements Hashable {
  readonly rules: GuardRules;
  /** In the order of their slots. */
  readonly #posts: Post[] = [];
  readonly #byAnt = new Map<number, Post>();
  readonly #called = new Map<number, number>();
  #version = 0;

  /**
   * How many guards make a post strong now: the rules', fewer with brave guards (M5-04). The
   * spider's system sets it before it looks, so its every question has it.
   */
  strongAt: number;
  /** How far round a post they watch for the spider now: farther by the skill (M5-04b). */
  alertMm: number;

  constructor(saved: GuardData, rules: GuardRules) {
    this.rules = rules;
    this.strongAt = rules.strong;
    this.alertMm = rules.alertMm;
    for (const data of saved.posts) this.#put(new Post(data, rules.radiusMm));
    for (const { ant, post } of saved.called) this.#called.set(ant, post);
  }

  /** Grows when a post is marked or removed, and when a guard comes or goes. */
  get version(): number {
    return this.#version;
  }

  get posts(): readonly Post[] {
    return this.#posts;
  }

  /** How many guards there are, the called ones too. */
  get size(): number {
    return this.#byAnt.size + this.#called.size;
  }

  /** The guards the player called into squads. */
  get called(): number {
    return this.#called.size;
  }

  /** Whether the player has marked a post. */
  get marked(): boolean {
    return this.#posts.some(({ slot }) => slot !== ENTRANCE_POST);
  }

  has(ant: number): boolean {
    return this.#byAnt.has(ant) || this.#called.has(ant);
  }

  /** The watch ant `ant` stands in now; null for a called one. */
  of(ant: number): Squad | null {
    return this.#byAnt.get(ant)?.watch ?? null;
  }

  bySlot(slot: number): Post | null {
    for (const post of this.#posts) if (post.slot === slot) return post;
    return null;
  }

  /** The post `squad` keeps; null for a player's squad. */
  keptBy(squad: Squad): Post | null {
    return isWatch(squad) ? (this.#posts.find(({ watch }) => watch === squad) ?? null) : null;
  }

  /** The lowest free slot the player may mark, or null. */
  freeSlot(): number | null {
    for (let slot = 1; slot <= this.rules.most; slot++) if (!this.bySlot(slot)) return slot;
    return null;
  }

  /** Whether (x, z) is so near a strong post that the spider leaves the ants there alone. */
  covers(x: number, z: number): boolean {
    for (const post of this.#posts) {
      if (post.strength < this.strongAt) continue;
      if (Math.hypot(post.x - x, post.z - z) <= this.alertMm) return true;
    }
    return false;
  }

  /** Whether any post is strong enough for the spider. */
  get strong(): boolean {
    for (const post of this.#posts) if (post.strength >= this.strongAt) return true;
    return false;
  }

  /**
   * Counts the soldiers standing at the posts (M8-01b): each is worth more than one guard, `might`
   * times as much by their skill (M5-04b).
   */
  weigh(population: Population, might = 1): void {
    for (const post of this.#posts) post.extra = 0;
    if (population.soldiers === 0) return;
    for (const ant of population.agents) {
      const post = ant.soldier ? this.#byAnt.get(ant.id) : undefined;
      if (post) post.extra += SOLDIER_BALANCE.fight * might - 1;
    }
  }

  /** A new post at (x, z). */
  mark(slot: number, x: number, z: number): void {
    this.#put(Post.at(slot, x, z, this.rules.radiusMm));
    this.#version++;
  }

  /** No post there any more: its guards have none until they are sent to another. */
  remove(slot: number): number[] {
    const post = this.bySlot(slot);
    if (!post) return [];
    const ants = [...post.watch.ants];
    for (const ant of ants) this.#byAnt.delete(ant);
    this.#posts.splice(this.#posts.indexOf(post), 1);
    this.#version++;
    return ants;
  }

  /** Ant `ant` stands at `post` from now on. */
  post(ant: number, post: Post): void {
    this.#byAnt.get(ant)?.watch.leave(ant);
    this.#called.delete(ant);
    post.watch.add(ant);
    this.#byAnt.set(ant, post);
    this.#version++;
  }

  /** Ant `ant` is a guard no more: it died, was hurt, or is not needed. */
  drop(ant: number): void {
    this.#byAnt.get(ant)?.watch.remove(ant);
    const was = this.#byAnt.delete(ant);
    if (this.#called.delete(ant) || was) this.#version++;
  }

  /** The player called ant `ant` into a squad; no guard: nothing happens. */
  call(ant: number): void {
    const post = this.#byAnt.get(ant);
    if (!post) return;
    post.watch.leave(ant);
    this.#byAnt.delete(ant);
    this.#called.set(ant, post.slot);
    this.#version++;
  }

  /** The called ones `out` says are in no squad any more go back, to where `smallest` is short. */
  comeBack(out: (ant: number) => boolean): void {
    for (const [ant, slot] of this.#called) {
      if (out(ant)) continue;
      const post = this.bySlot(slot) ?? this.smallest();
      if (post) this.post(ant, post);
    }
  }

  /** The guard called last, or null. */
  lastCalled(): number | null {
    let last: number | null = null;
    for (const ant of this.#called.keys()) last = ant;
    return last;
  }

  /** How many belong to `post`: those there and those called from it. */
  belonging(post: Post): number {
    let n = post.watch.size;
    for (const slot of this.#called.values()) if (slot === post.slot) n++;
    return n;
  }

  /** The post with the fewest guards, the first on a tie; null without any. */
  smallest(): Post | null {
    return this.#extreme(-1);
  }

  /** The post with the most guards standing at it, the last on a tie. */
  largest(): Post | null {
    return this.#extreme(1);
  }

  /** Drops the ones `alive` says are gone. */
  keep(alive: (ant: number) => boolean): void {
    for (const ant of this.#byAnt.keys()) if (!alive(ant)) this.drop(ant);
    for (const ant of this.#called.keys()) if (!alive(ant)) this.drop(ant);
  }

  data(): GuardData {
    return {
      posts: this.#posts.map((post) => post.data()),
      called: [...this.#called].map(([ant, post]) => ({ ant, post })),
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#posts.length);
    for (const post of this.#posts) post.hashInto(hasher);
    hasher.uint32(this.#called.size);
    for (const [ant, post] of this.#called) hasher.uint32(ant).uint32(post);
  }

  #extreme(sign: 1 | -1): Post | null {
    let best: Post | null = null;
    let most = Number.NEGATIVE_INFINITY;
    for (const post of this.#posts) {
      const n = sign * this.belonging(post);
      if (n > most || (sign > 0 && n === most)) {
        best = post;
        most = n;
      }
    }
    return best;
  }

  #put(post: Post): void {
    if (this.bySlot(post.slot)) throw new RangeError(`Post ${post.slot} is there already`);
    for (const ant of post.watch.ants) {
      if (this.has(ant)) throw new RangeError(`Ant ${ant} keeps two posts`);
      this.#byAnt.set(ant, post);
    }
    this.#posts.push(post);
    this.#posts.sort((a, b) => a.slot - b.slot);
  }
}
