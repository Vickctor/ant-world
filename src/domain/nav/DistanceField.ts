import { MAX_CELL_COST, type NavGraph, STEP_DIAGONAL, UNREACHABLE } from './NavGraph';

/** Buckets of the queue: more than the largest step cost, a power of two for the mask. */
const BUCKETS = 64;
const BUCKET_MASK = BUCKETS - 1;
if (STEP_DIAGONAL + MAX_CELL_COST >= BUCKETS) {
  throw new Error('Step costs must stay below the bucket count');
}
/** First room of each bucket; it doubles when full (once, then reused). */
const BUCKET_START = 64;

/**
 * Step costs to one goal cell from every cell of a region; `UNREACHABLE` where cut off
 * (docs/ARCHITECTURE.md "Navigáció").
 *
 * Built lazily (M7-02, ADR-0088): Dijkstra from the goal runs only as far as the cells asked
 * for. Distances settle in increasing order, so a cell no farther than the search front is
 * final, and `get` widens the search until the cell asked for is: every answer equals the
 * full build's. Ants near the goal never pay for the far forest; a field asked about its far
 * side is finished in one go, once.
 *
 * Step costs are small integers (a step, plus what the cell stepped onto adds), so the queue
 * is a ring of buckets (Dial's algorithm): every open distance lies within one step cost of
 * the smallest, so cost-mod-64 buckets never mix two distances. A lowered cell is queued
 * again and its stale entry skipped when popped. The buckets are kept between builds: a
 * build allocates nothing once they have grown.
 */
export class DistanceField {
  readonly dist: Uint16Array;
  goal = -1;
  /** The graph version the field was built against; older than the graph = stale. */
  navVersion = -1;
  #graph: NavGraph | null = null;
  /** Every distance below this is final, and so is one equal to it. */
  #front = 0;
  /** Queue entries not yet popped (stale ones included). */
  #queued = 0;
  readonly #buckets: Int32Array[] = [];
  readonly #sizes = new Int32Array(BUCKETS);

  constructor(cellCount: number) {
    this.dist = new Uint16Array(cellCount).fill(UNREACHABLE);
    for (let b = 0; b < BUCKETS; b++) this.#buckets.push(new Int32Array(BUCKET_START));
  }

  /** The final distance from `cell` to the goal, widening the search as far as it takes. */
  get(cell: number): number {
    const dist = this.dist;
    while (this.#queued > 0 && (dist[cell] ?? UNREACHABLE) > this.#front) this.#settleNext();
    return dist[cell] ?? UNREACHABLE;
  }

  /** Starts the field afresh towards `goal` on `graph`; nothing is searched yet. */
  reset(graph: NavGraph, goal: number): void {
    this.dist.fill(UNREACHABLE);
    this.#sizes.fill(0);
    this.goal = goal;
    this.navVersion = graph.version;
    this.#graph = graph;
    this.#front = 0;
    this.#queued = 0;
    if (!graph.isWalkable(goal)) return;
    this.dist[goal] = 0;
    this.#push(goal, 0);
  }

  /** Searches the whole region now (the measurement scene's bench, tests). */
  complete(): void {
    while (this.#queued > 0) this.#settleNext();
  }

  /** Pops the nearest open cell and lowers its neighbours through it. */
  #settleNext(): void {
    for (;;) {
      const bucket = this.#front & BUCKET_MASK;
      const size = this.#sizes[bucket] ?? 0;
      if (size === 0) {
        this.#front++;
        continue;
      }
      const cell = this.#buckets[bucket]?.[size - 1] ?? -1;
      this.#sizes[bucket] = size - 1;
      this.#queued--;
      // A cell lowered since it was queued here has a newer entry: skip this one.
      if (this.dist[cell] !== this.#front) {
        if (this.#queued === 0) return;
        continue;
      }
      this.#relax(cell);
      return;
    }
  }

  /** Lowers the distances of `cell`'s neighbours through it and queues them. */
  #relax(cell: number): void {
    const graph = this.#graph;
    if (!graph) return;
    const { masks, deltas, costs } = graph.adjacency;
    const extra = graph.cellCost;
    const dist = this.dist;
    const current = this.#front;
    // A path from a neighbour comes onto this cell: what the cell adds counts once.
    const onto = extra ? Math.min(MAX_CELL_COST, extra[cell] ?? 0) : 0;
    let mask = masks[cell] ?? 0;
    while (mask !== 0) {
      const low = mask & -mask;
      const k = 31 - Math.clz32(low);
      mask ^= low;
      const neighbour = cell + (deltas[k] ?? 0);
      const candidate = current + (costs[k] ?? 0) + onto;
      if (candidate >= (dist[neighbour] ?? UNREACHABLE)) continue;
      dist[neighbour] = candidate;
      this.#push(neighbour, candidate);
    }
  }

  #push(cell: number, distance: number): void {
    const bucket = distance & BUCKET_MASK;
    const size = this.#sizes[bucket] ?? 0;
    let room = this.#buckets[bucket] ?? new Int32Array(BUCKET_START);
    if (size === room.length) {
      const grown = new Int32Array(room.length * 2);
      grown.set(room);
      this.#buckets[bucket] = grown;
      room = grown;
    }
    room[size] = cell;
    this.#sizes[bucket] = size + 1;
    this.#queued++;
  }
}
