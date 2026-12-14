import { MAX_CELL_COST, type NavGraph, STEP_DIAGONAL, UNREACHABLE } from './NavGraph';

/** Step costs to one goal cell from every cell of a region; `UNREACHABLE` where cut off. */
export class DistanceField {
  readonly dist: Uint16Array;
  goal = -1;
  /** The graph version the field was built against; older than the graph = stale. */
  navVersion = -1;

  constructor(cellCount: number) {
    this.dist = new Uint16Array(cellCount).fill(UNREACHABLE);
  }

  get(cell: number): number {
    return this.dist[cell] ?? UNREACHABLE;
  }
}

/** Buckets of the queue: more than the largest step cost, a power of two for the mask. */
const BUCKETS = 64;
const BUCKET_MASK = BUCKETS - 1;
if (STEP_DIAGONAL + MAX_CELL_COST >= BUCKETS) {
  throw new Error('Step costs must stay below the bucket count');
}

/**
 * Builds distance fields with Dijkstra over the graph's neighbour masks. Step costs are small
 * integers (a step, plus what the cell stepped onto adds), so the queue is a ring of buckets
 * (Dial's algorithm): every open distance lies within one step cost of the smallest, so
 * cost-mod-64 buckets never mix two distances.
 * Each bucket is a doubly linked list over cells, so lowering a distance moves the cell in
 * O(1). The lists are kept between builds: a build allocates nothing.
 */
export class FieldBuilder {
  readonly #next: Int32Array;
  readonly #prev: Int32Array;
  readonly #head = new Int32Array(BUCKETS);

  constructor(cellCount: number) {
    this.#next = new Int32Array(cellCount);
    this.#prev = new Int32Array(cellCount);
  }

  // biome-ignore lint/complexity/noExcessiveCognitiveComplexity lint/complexity/noExcessiveLinesPerFunction: legacy (M2-02b, ADR-0033): split it when you next change it
  build(graph: NavGraph, goal: number, field: DistanceField): void {
    const dist = field.dist;
    dist.fill(UNREACHABLE);
    field.goal = goal;
    field.navVersion = graph.version;
    if (!graph.isWalkable(goal)) {
      return;
    }
    const { masks, deltas, costs } = graph.adjacency;
    const extra = graph.cellCost;
    const next = this.#next;
    const prev = this.#prev;
    const head = this.#head;
    head.fill(-1);

    dist[goal] = 0;
    next[goal] = -1;
    prev[goal] = -1;
    head[0] = goal;
    let open = 1;
    let current = 0;
    while (open > 0) {
      const bucket = current & BUCKET_MASK;
      const cell = head[bucket] ?? -1;
      if (cell < 0) {
        current++;
        continue;
      }
      // Pop the bucket's first cell: its distance is `current`, and final.
      const after = next[cell] ?? -1;
      head[bucket] = after;
      if (after >= 0) prev[after] = -1;
      open--;

      // A path from a neighbour comes onto this cell: what the cell adds counts once.
      const onto = extra ? Math.min(MAX_CELL_COST, extra[cell] ?? 0) : 0;
      let mask = masks[cell] ?? 0;
      while (mask !== 0) {
        const low = mask & -mask;
        const k = 31 - Math.clz32(low);
        mask ^= low;
        const neighbour = cell + (deltas[k] ?? 0);
        const candidate = current + (costs[k] ?? 0) + onto;
        const known = dist[neighbour] ?? UNREACHABLE;
        if (candidate >= known) continue;
        if (known === UNREACHABLE) {
          open++;
        } else {
          // Still queued at its old distance: unlink it there.
          const p = prev[neighbour] ?? -1;
          const n = next[neighbour] ?? -1;
          if (p >= 0) next[p] = n;
          else head[known & BUCKET_MASK] = n;
          if (n >= 0) prev[n] = p;
        }
        dist[neighbour] = candidate;
        const target = candidate & BUCKET_MASK;
        const first = head[target] ?? -1;
        next[neighbour] = first;
        prev[neighbour] = -1;
        if (first >= 0) prev[first] = neighbour;
        head[target] = neighbour;
      }
    }
  }
}
