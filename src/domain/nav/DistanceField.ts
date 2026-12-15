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

  build(graph: NavGraph, goal: number, field: DistanceField): void {
    const dist = field.dist;
    dist.fill(UNREACHABLE);
    field.goal = goal;
    field.navVersion = graph.version;
    if (!graph.isWalkable(goal)) {
      return;
    }
    const adjacency = graph.adjacency;
    const extra = graph.cellCost;
    const head = this.#head;
    head.fill(-1);

    dist[goal] = 0;
    this.#next[goal] = -1;
    this.#prev[goal] = -1;
    head[0] = goal;
    let open = 1;
    let current = 0;
    while (open > 0) {
      const cell = this.#pop(current & BUCKET_MASK);
      if (cell < 0) {
        current++;
        continue;
      }
      open--;
      // A path from a neighbour comes onto this cell: what the cell adds counts once.
      const onto = extra ? Math.min(MAX_CELL_COST, extra[cell] ?? 0) : 0;
      open += this.#relax(adjacency, dist, cell, current, onto);
    }
  }

  /** Pops the bucket's first cell (its distance is the current one, and final), or −1. */
  #pop(bucket: number): number {
    const head = this.#head;
    const cell = head[bucket] ?? -1;
    if (cell < 0) return -1;
    const after = this.#next[cell] ?? -1;
    head[bucket] = after;
    if (after >= 0) this.#prev[after] = -1;
    return cell;
  }

  /**
   * Lowers the distances of `cell`'s neighbours through it (at `current`, plus `onto` for
   * what `cell` adds) and requeues them; returns how many were newly opened.
   */
  #relax(
    adjacency: NavGraph['adjacency'],
    dist: Uint16Array,
    cell: number,
    current: number,
    onto: number,
  ): number {
    const { masks, deltas, costs } = adjacency;
    let opened = 0;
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
        opened++;
      } else {
        this.#unlink(neighbour, known & BUCKET_MASK);
      }
      dist[neighbour] = candidate;
      this.#pushFront(neighbour, candidate & BUCKET_MASK);
    }
    return opened;
  }

  /** Takes a cell still queued at its old distance out of that bucket. */
  #unlink(cell: number, bucket: number): void {
    const next = this.#next;
    const prev = this.#prev;
    const p = prev[cell] ?? -1;
    const n = next[cell] ?? -1;
    if (p >= 0) next[p] = n;
    else this.#head[bucket] = n;
    if (n >= 0) prev[n] = p;
  }

  #pushFront(cell: number, bucket: number): void {
    const head = this.#head;
    const first = head[bucket] ?? -1;
    this.#next[cell] = first;
    this.#prev[cell] = -1;
    if (first >= 0) this.#prev[first] = cell;
    head[bucket] = cell;
  }
}
