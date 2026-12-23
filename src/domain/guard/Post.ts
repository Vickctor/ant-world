import type { StateHasher } from '../core/StateHasher';
import { NOTHING_CARRIED, Squad, type SquadData } from '../squad/Squad';

/** The entrance's post: guarded while the player has marked no other (MS-10). */
export const ENTRANCE_POST = 0;

/** A watch is a squad of the guard's own: numbered from here, above the player's squads. */
const FIRST_WATCH = 100;

/** Whether `squad` keeps a guard post (MS-10), and is not one of the player's. */
export function isWatch(squad: { readonly slot: number }): boolean {
  return squad.slot >= FIRST_WATCH;
}

/** The post the watch numbered `slot` keeps. */
export function postOf(slot: number): number {
  return slot - FIRST_WATCH;
}

/** A guard post as plain data: where it is, its watch, and what it has done about the spider. */
export interface PostData {
  /** 1 … the most posts; `ENTRANCE_POST` for the one nobody marked. */
  readonly slot: number;
  /** Where it stands (mm). */
  readonly x: number;
  readonly z: number;
  readonly watch: Omit<
    SquadData,
    'slot' | 'item' | 'awake' | 'loads' | 'carried' | 'radiusMm' | 'leader'
  >;
  /** The spider it has sent word home about, and the one it has given up on; null: none. */
  readonly told: number | null;
  readonly gaveUp: number | null;
}

/**
 * A guard post (MS-10, ADR-0071) and its watch: the guards standing there. The watch walks and
 * fights as a squad does, so it is one; it goes after a spider and comes back to the post.
 */
export class Post {
  readonly slot: number;
  readonly x: number;
  readonly z: number;
  readonly watch: Squad;
  readonly #radiusMm: number;
  told: number | null;
  gaveUp: number | null;
  /** What its soldiers are worth above their number (M8-01b); `Guards.weigh` sets it. */
  extra = 0;

  constructor(data: PostData, radiusMm: number) {
    this.slot = data.slot;
    this.x = data.x;
    this.z = data.z;
    this.told = data.told;
    this.gaveUp = data.gaveUp;
    this.#radiusMm = radiusMm;
    // Out at night too (the owner's choice): its order counts as a night's.
    const rest = {
      slot: FIRST_WATCH + data.slot,
      item: null,
      awake: true,
      loads: 0,
      carried: NOTHING_CARRIED,
      radiusMm,
    };
    // A post's watch has no leader (M10-04).
    this.watch = new Squad({ ...data.watch, ...rest, leader: null });
  }

  /** How many workers its guards count for: a soldier for two (M8-01b). */
  get strength(): number {
    return this.watch.size + this.extra;
  }

  /** An empty post at (x, z). */
  static at(slot: number, x: number, z: number, radiusMm: number): Post {
    const watch = {
      x,
      z,
      prey: null,
      sent: 0,
      attacking: false,
      waitedMs: 0,
      ants: [],
      leader: null,
    };
    return new Post({ slot, x, z, watch, told: null, gaveUp: null }, radiusMm);
  }

  /** Its guards go after insect `prey`, at (x, z). */
  engage(prey: number, x: number, z: number): void {
    this.watch.send({ ...this.watch.order, prey, x, z });
  }

  /** Its guards come back to the post. */
  standDown(): void {
    const { x, z } = this;
    this.watch.send({ x, z, radiusMm: this.#radiusMm, item: null, prey: null, awake: true });
  }

  data(): PostData {
    const { slot, x, z, told, gaveUp } = this;
    const { x: wx, z: wz, prey, sent, attacking, waitedMs, ants } = this.watch.data();
    const watch = { x: wx, z: wz, prey, sent, attacking, waitedMs, ants };
    return { slot, x, z, watch, told, gaveUp };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.slot).float64(this.x).float64(this.z);
    hasher.float64(this.told ?? -1).float64(this.gaveUp ?? -1);
    this.watch.hashInto(hasher);
  }
}
