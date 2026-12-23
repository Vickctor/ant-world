import { Locomotion } from '../agents/Locomotion';
import { RouteFollower } from '../agents/RouteFollower';
import type { Hashable, StateHasher } from '../core/StateHasher';
import type { NavGraph } from '../nav/NavGraph';
import type { Pathfinder } from '../nav/Pathfinder';
import { REGION_PLANT, REGION_SURFACE } from '../world/Region';
import { Prey, type PreyMeals, type PreyMood, type PreyShape, type PreyVisit } from './Prey';

/** An insect as the save holds it (schema 34): its visit, what it is at and where it stands. */
export interface SavedPreyItem extends PreyVisit, PreyMood, PreyShape, PreyMeals {
  readonly region: number;
  readonly cell: number;
  readonly target: number;
  readonly pose: readonly number[];
}

export interface SavedPrey {
  /** The last slot whose insect has come; null before the first. */
  readonly lastSlot: number | null;
  /** The last garden day whose spider has come (MS-11, schema 34); null before the first look. */
  readonly spiderDay: number | null;
  readonly items: readonly SavedPreyItem[];
}

/** The joined graphs the insects walk on: the garden's ground and its plants (the ants' own). */
export interface PreyWorld {
  readonly graphs: readonly NavGraph[];
  readonly paths: Pathfinder;
  /** By the plant's index, the ground at its foot (mm): where one up on it is hunted (MS-09). */
  readonly feet?: readonly { readonly x: number; readonly z: number }[];
}

/**
 * The living insects in the garden (MS-08), in id order, and their movement: the ants' own
 * `Locomotion` over the same ground and plants, but with slots of their own, so the colony never
 * counts them in its crowding.
 */
export class PreyHerd implements Hashable {
  readonly moves: Locomotion;
  readonly route: RouteFollower;
  readonly #items: Prey[] = [];
  readonly #free: number[] = [];
  readonly #feet: readonly { readonly x: number; readonly z: number }[];
  #lastSlot: number | null;
  /** The last garden day whose spider has come; later than today while one keeps away (MS-11). */
  spiderDay: number | null;
  /**
   * What draws the hunting insects besides the ants' doorway (mm): a feast (M5-03b). Not saved:
   * its system sets it before every walk.
   */
  lure: { readonly x: number; readonly z: number } | null = null;

  constructor(world: PreyWorld, capacity: number, saved: SavedPrey | null = null) {
    this.moves = new Locomotion(capacity, world.graphs);
    this.route = new RouteFollower(this.moves, world.paths, 1);
    this.#feet = world.feet ?? [];
    for (let slot = capacity - 1; slot >= 0; slot--) this.#free.push(slot);
    this.#lastSlot = saved?.lastSlot ?? null;
    this.spiderDay = saved?.spiderDay ?? null;
    for (const item of saved?.items ?? []) this.#restore(item);
  }

  get items(): readonly Prey[] {
    return this.#items;
  }

  get lastSlot(): number | null {
    return this.#lastSlot;
  }

  drawnUpTo(slot: number): void {
    this.#lastSlot = slot;
  }

  get full(): boolean {
    return this.#free.length === 0;
  }

  byId(id: number): Prey | null {
    for (const prey of this.#items) if (prey.id === id) return prey;
    return null;
  }

  /** Where the ants hunt `prey` (x, z into `out`): where it stands, or its plant's foot (MS-09). */
  spot(prey: Prey, out: Float32Array): void {
    const foot = this.#feet[(this.moves.region[prey.slot] ?? 0) - REGION_PLANT];
    this.moves.position(prey.slot, out, 0);
    out[0] = foot?.x ?? out[0] ?? 0;
    out[1] = foot?.z ?? out[2] ?? 0;
  }

  /**
   * The ground the ants hunt `prey` on (M7-02c2c1): its own, or the fine forest's for one up on a
   * plant.
   */
  groundOf(prey: Prey): number {
    const region = this.moves.region[prey.slot] ?? 0;
    const onPlant = region >= REGION_PLANT && region - REGION_PLANT < this.#feet.length;
    return onPlant ? REGION_SURFACE : region;
  }

  /**
   * Takes in a visitor, facing the garden's middle from its place at the edge: on region
   * `region`'s ground, the fine forest's or the 20 m forest's (M7-02c2c1).
   */
  add(visit: PreyVisit, region = 0): Prey {
    const slot = this.#free.pop();
    if (slot === undefined) throw new RangeError('No room for another insect');
    const prey = this.#insert(new Prey(visit), slot);
    this.moves.place(slot, region, visit.entryCell, 0);
    this.route.bump(slot);
    return prey;
  }

  remove(prey: Prey): void {
    const at = this.#items.indexOf(prey);
    if (at >= 0) this.removeAt(at);
  }

  removeAt(index: number): void {
    const [prey] = this.#items.splice(index, 1);
    if (!prey) return;
    this.moves.clearTarget(prey.slot);
    this.#free.push(prey.slot);
  }

  save(): SavedPrey {
    const { moves } = this;
    return {
      lastSlot: this.#lastSlot,
      spiderDay: this.spiderDay,
      items: this.#items.map((prey) => ({
        ...prey.data(),
        region: moves.region[prey.slot] ?? 0,
        cell: moves.cell[prey.slot] ?? 0,
        target: moves.target[prey.slot] ?? -1,
        pose: moves.poseState(prey.slot),
      })),
    };
  }

  hashInto(hasher: StateHasher): void {
    const { moves } = this;
    hasher.float64(this.#lastSlot ?? -1).float64(this.spiderDay ?? -1);
    hasher.uint32(this.#items.length);
    for (const prey of this.#items) {
      hasher.add(prey);
      hasher.uint32(moves.region[prey.slot] ?? 0).uint32(moves.cell[prey.slot] ?? 0);
      hasher.float64(moves.target[prey.slot] ?? -1);
      for (const value of moves.poseState(prey.slot)) hasher.float64(value);
    }
  }

  #insert(prey: Prey, slot: number): Prey {
    const items = this.#items;
    let at = items.length;
    while (at > 0 && (items[at - 1]?.id ?? -1) > prey.id) at--;
    if (items[at - 1]?.id === prey.id) throw new RangeError(`Insect ${prey.id} is here already`);
    prey.slot = slot;
    items.splice(at, 0, prey);
    return prey;
  }

  #restore(item: SavedPreyItem): void {
    const slot = this.#free.pop();
    if (slot === undefined) throw new RangeError('More insects saved than there is room for');
    this.#insert(new Prey(item, item, item, item), slot);
    this.moves.restore(slot, item.region, item.cell, item.target, 0, item.pose);
  }
}
