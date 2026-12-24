import type { ChamberBox } from '../world/NestZones';
import type { DigMarkData } from './NestDigging';

/** Where the nest's slice lies under the garden, and what a second way out needs (M8-04). */
export interface DoorRules {
  /** The slice's column of the first entrance's shaft, its columns, rows and voxel edge. */
  readonly firstXVoxel: number;
  readonly widthVoxels: number;
  readonly heightVoxels: number;
  readonly voxelMm: number;
  /** The new shaft: how deep it is dug straight down, and its half width. */
  readonly depthVoxels: number;
  readonly halfWidthVoxels: number;
  /** No nearer to the first one, or to the slice's sides. */
  readonly apartVoxels: number;
  readonly marginVoxels: number;
}

/** A way between the nest and the garden: its column of the slice, and its place outside (mm). */
export interface Door {
  readonly xVoxel: number;
  readonly x: number;
  readonly z: number;
}

/**
 * The nest's ways out (M8-04, ADR-0148): the entrance, and the second one the colony may dig on
 * the slice's line. Whatever a new way out changes follows it (`follow`), in a loaded game as in
 * the one where it was dug.
 */
export class NestDoors {
  readonly rules: DoorRules;
  readonly first: Door;
  readonly #list: Door[];
  readonly #followers: ((door: Door) => void)[] = [];

  constructor(
    rules: DoorRules,
    entrance: { readonly x: number; readonly z: number },
    second: number | null = null,
  ) {
    this.rules = rules;
    this.first = { xVoxel: rules.firstXVoxel, x: entrance.x, z: entrance.z };
    this.#list = [this.first];
    if (second !== null) this.open(second);
  }

  /** The open ones, the entrance first. */
  get list(): readonly Door[] {
    return this.#list;
  }

  get second(): Door | null {
    return this.#list[1] ?? null;
  }

  /** The garden's x above column `xVoxel` of the slice (mm). */
  gardenX(xVoxel: number): number {
    return this.first.x + (xVoxel - this.first.xVoxel) * this.rules.voxelMm;
  }

  /** The second one is dug through at column `xVoxel`; there is no third. */
  open(xVoxel: number): void {
    if (this.second) return;
    const door = { xVoxel, x: this.gardenX(xVoxel), z: this.first.z };
    this.#list.push(door);
    for (const follow of this.#followers) follow(door);
  }

  /** Calls `follow` with the second way out: now if it is open, else when it is dug. */
  follow(follow: (door: Door) => void): void {
    this.#followers.push(follow);
    if (this.second) follow(this.second);
  }

  /** The one nearest to garden point (x, z). */
  nearest(x: number, z: number): Door {
    let best = this.first;
    let least = Number.POSITIVE_INFINITY;
    for (const door of this.#list) {
      const away = Math.hypot(x - door.x, z - door.z);
      if (away >= least) continue;
      least = away;
      best = door;
    }
    return best;
  }

  /** How far garden point (x, z) lies from the nearest one (mm). */
  awayMm(x: number, z: number): number {
    const door = this.nearest(x, z);
    return Math.hypot(x - door.x, z - door.z);
  }

  /** The one nearest to column `xVoxel` of the slice. */
  above(xVoxel: number): Door {
    const { first, second } = this;
    if (!second) return first;
    const [a, b] = [Math.abs(xVoxel - first.xVoxel), Math.abs(xVoxel - second.xVoxel)];
    return b < a ? second : first;
  }

  /** The shaft dug for a way out at column `xVoxel`: from the ground's top straight down. */
  box(xVoxel: number): ChamberBox {
    return shaftBox(this.rules, xVoxel);
  }
}

/** The shaft of a way out at column `xVoxel`, as `rules` have it dug. */
export function shaftBox(rules: DoorRules, xVoxel: number): ChamberBox {
  const { halfWidthVoxels: half, heightVoxels, depthVoxels } = rules;
  const y1 = heightVoxels - 1;
  return { x0: xVoxel - half, y0: heightVoxels - depthVoxels, x1: xVoxel + half, y1 };
}

/** Whether `mark` is a way out's shaft: only that reaches the ground's top row. */
export function isDoorMark(mark: Pick<DigMarkData, 'y1'>, heightVoxels: number): boolean {
  return mark.y1 === heightVoxels - 1;
}
