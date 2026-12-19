import type { Portal, RegionCell, RegionId } from '../world/Region';
import { DistanceField } from './DistanceField';
import { ANCHOR_FLOATS, type NavGraph, UNREACHABLE } from './NavGraph';

/** A portal seen from one region: the cell here and where it leads. */
export interface PortalSides {
  readonly here: RegionCell;
  readonly there: RegionCell;
}

/** A portal side with where its cell lies on the ground (mm), to pick the nearest of several. */
interface PlacedSides extends PortalSides {
  readonly x: number;
  readonly z: number;
}

interface CacheEntry {
  readonly field: DistanceField;
  goal: number;
  lastUse: number;
}

/** Fields rebuilt per tick at most, when walls changed (docs/ARCHITECTURE.md "Navigáció"). */
const REBUILDS_PER_TICK = 2;

/**
 * Paths across regions (docs/ARCHITECTURE.md "Navigáció"): within a region, ants follow a
 * distance field to their goal, cached per region (least recently used goes); towards
 * another region they follow the field to the portal that leads there, or to the first
 * portal on the way when no portal joins the two (the nest and a plant meet in the garden).
 *
 * A field whose graph changed is started afresh, at most `REBUILDS_PER_TICK` per tick; until
 * then the stale one is used (a new cell is simply not on it yet). A goal asked for the first
 * time is always started at once. Either way the field searches only as far as it is asked
 * (`DistanceField`, M7-02).
 */
export class Pathfinder {
  readonly #graphs: readonly NavGraph[];
  /** For a region pair: every portal joining them (the 20 m forest has several, M7-02c2). */
  readonly #sides = new Map<number, PlacedSides[]>();
  /** For a region pair: the portal side to take first (fewest portals on the way). */
  readonly #firstHop = new Map<number, PortalSides>();
  readonly #cache: CacheEntry[][];
  #uses = 0;
  #rebuildBudget = REBUILDS_PER_TICK;
  #builds = 0;

  /** `cacheSize`: fields kept per region, one number for all or one per region. */
  constructor(
    graphs: readonly NavGraph[],
    portals: readonly Portal[],
    cacheSize: number | readonly number[] = 16,
  ) {
    this.#graphs = graphs;
    for (const portal of portals) {
      this.#join(portal.a, portal.b);
      this.#join(portal.b, portal.a);
    }
    this.#route(graphs.length);
    this.#cache = graphs.map((graph, region) =>
      Array.from(
        { length: typeof cacheSize === 'number' ? cacheSize : (cacheSize[region] ?? 16) },
        () => ({
          field: new DistanceField(graph.cellCount),
          goal: -1,
          lastUse: -1,
        }),
      ),
    );
  }

  #join(here: RegionCell, there: RegionCell): void {
    const anchor = new Float32Array(ANCHOR_FLOATS);
    this.graph(here.region).anchor(here.cell, anchor, 0);
    const key = sideKey(here.region, there.region);
    const list = this.#sides.get(key) ?? [];
    list.push({ here, there, x: anchor[0] ?? 0, z: anchor[2] ?? 0 });
    this.#sides.set(key, list);
  }

  /** Fields built so far (first builds and rebuilds). */
  get builds(): number {
    return this.#builds;
  }

  graph(region: RegionId): NavGraph {
    const graph = this.#graphs[region];
    if (!graph) throw new RangeError(`Unknown region ${region}`);
    return graph;
  }

  /**
   * Drops every field of `region`, so each is built afresh, at once, when next asked for: for
   * a change every way must follow from the next step on (the garden's marks), and that a
   * loaded game, whose fields are all new, follows the same ways.
   */
  forget(region: RegionId): void {
    for (const entry of this.#cache[region] ?? []) {
      entry.goal = -1;
      entry.lastUse = -1;
    }
  }

  /** Call once per tick: renews the rebuild budget. */
  beginTick(): void {
    this.#rebuildBudget = REBUILDS_PER_TICK;
  }

  field(region: RegionId, goal: number): DistanceField {
    const graph = this.graph(region);
    const entries = this.#cache[region] ?? [];
    let oldest: CacheEntry | undefined;
    for (const entry of entries) {
      if (entry.goal === goal) {
        entry.lastUse = ++this.#uses;
        if (entry.field.navVersion !== graph.version && this.#rebuildBudget > 0) {
          this.#rebuildBudget--;
          this.#build(region, graph, goal, entry.field);
        }
        return entry.field;
      }
      if (!oldest || entry.lastUse < oldest.lastUse) oldest = entry;
    }
    if (!oldest) throw new Error('Empty field cache');
    oldest.goal = goal;
    oldest.lastUse = ++this.#uses;
    this.#build(region, graph, goal, oldest.field);
    return oldest.field;
  }

  /**
   * The portal side in `from` to take towards region `to`, and its other side: the one that
   * leads there, or the first one on the way; null when no way leads there.
   */
  portalBetween(from: RegionId, to: RegionId): PortalSides | null {
    return this.#firstHop.get(sideKey(from, to)) ?? null;
  }

  /**
   * As `portalBetween`, but where several portals lead on to the next region, the one whose
   * cell lies nearest to (x, z): the goal, or where the way goes on (M7-02c2).
   */
  portalToward(from: RegionId, to: RegionId, x: number, z: number): PortalSides | null {
    const hop = this.#firstHop.get(sideKey(from, to));
    if (!hop) return null;
    const list = this.#sides.get(sideKey(from, hop.there.region));
    if (!list || list.length < 2) return hop;
    let best: PortalSides = hop;
    let nearest = Number.POSITIVE_INFINITY;
    for (const sides of list) {
      const d = (sides.x - x) ** 2 + (sides.z - z) ** 2;
      if (d < nearest) {
        nearest = d;
        best = sides;
      }
    }
    return best;
  }

  /** Breadth-first over the portals from every region: the first portal towards each other. */
  #route(regions: number): void {
    for (let from = 0; from < regions; from++) {
      const first = new Map<number, PortalSides>();
      const queue = [from];
      const seen = new Set([from]);
      while (queue.length > 0) {
        const here = queue.shift() ?? from;
        this.#visit(from, here, regions, first, queue, seen);
      }
      for (const [to, sides] of first) this.#firstHop.set(sideKey(from, to), sides);
    }
  }

  /** One breadth-first step from `here`: queues the regions its portals reach first. */
  #visit(
    from: RegionId,
    here: RegionId,
    regions: number,
    first: Map<number, PortalSides>,
    queue: number[],
    seen: Set<number>,
  ): void {
    for (let next = 0; next < regions; next++) {
      const sides = this.#sides.get(sideKey(here, next))?.[0];
      if (!sides || seen.has(next)) continue;
      seen.add(next);
      first.set(next, here === from ? sides : (first.get(here) ?? sides));
      queue.push(next);
    }
  }

  /**
   * The next cell downhill on `field` from `from`, or −1 at the goal (or cut off): the
   * neighbour whose distance, with what stepping onto it costs (an avoid mark, M1-08), is
   * least. Among equally good neighbours `tieBreak` picks, so ants spread over parallel lanes.
   */
  nextStep(region: RegionId, from: number, field: DistanceField, tieBreak: number): number {
    const graph = this.graph(region);
    const { masks, deltas } = graph.adjacency;
    const extra = graph.cellCost;
    const here = field.get(from);
    let best = here;
    let ties = 0;
    let choice = -1;
    let mask = masks[from] ?? 0;
    while (mask !== 0) {
      const low = mask & -mask;
      mask ^= low;
      const cell = from + (deltas[31 - Math.clz32(low)] ?? 0);
      const d = stepDistance(field, extra, cell);
      if (d >= here) continue;
      if (d < best) {
        best = d;
        ties = 1;
        choice = cell;
      } else if (d === best) {
        ties++;
        if (tieBreak % ties === 0) choice = cell;
      }
    }
    return choice;
  }

  /**
   * Looks up to `steps` cells down the field and returns the farthest one in a straight line
   * of sight (the next step when there is no shortcut), or −1 at the goal.
   */
  lookahead(
    region: RegionId,
    from: number,
    field: DistanceField,
    tieBreak: number,
    steps: number,
  ): number {
    const graph = this.graph(region);
    let cell = this.nextStep(region, from, field, tieBreak);
    if (cell < 0) return -1;
    let farthest = cell;
    for (let k = 1; k < steps; k++) {
      cell = this.nextStep(region, cell, field, tieBreak);
      if (cell < 0 || !graph.lineOfSight(from, cell)) break;
      farthest = cell;
    }
    return farthest;
  }

  #build(_region: RegionId, graph: NavGraph, goal: number, field: DistanceField): void {
    field.reset(graph, goal);
    this.#builds++;
  }
}

/**
 * The distance left from `cell` with what stepping onto it costs, or +∞ when `cell` is cut
 * off (so it is never better than where the ant stands).
 */
function stepDistance(field: DistanceField, extra: NavGraph['cellCost'], cell: number): number {
  const left = field.get(cell);
  if (left >= UNREACHABLE) return Number.POSITIVE_INFINITY;
  return extra ? left + (extra[cell] ?? 0) : left;
}

function sideKey(from: RegionId, to: RegionId): number {
  return from * 256 + to;
}
