import type { VoxelGrid } from '../soil/VoxelGrid';

/** How much room the nest gives (content/balance/colony.ts COLONY_ROOM). */
export interface RoomBalance {
  /** Cavity of the nest per grown ant (mm³); the young have the brood chambers (M3-02c). */
  readonly cavityMm3PerAnt: number;
  /** The queen lays `1 − fill^power` of her eggs in a nest `fill` full. */
  readonly crowdingPower: number;
  /** Never more than this many, whatever the nest: the game's live ants (COLONY_LIMITS). */
  readonly maxAnts: number;
}

/**
 * The room in the nest (M2-07, ADR-0041): as in life, its cavities (tunnels and chambers)
 * give the colony its room, and a crowded nest slows the queen's laying softly, long before
 * it is full, so the colony comes close to its room but does not reach it. The nest of M2 is
 * the starting one; the colony's digging (M3) makes more room. Counted from the soil again
 * whenever the soil changes.
 */
export class NestRoom {
  readonly #grid: VoxelGrid | null;
  readonly #balance: RoomBalance;
  readonly #roomy: () => number;
  #version = -1;
  #factor = 1;
  #room = 0;

  /**
   * `grid` null: no nest (the measurement scene), the room is the game's limit. `roomy`: how
   * many times the room its chambers give (M5-04, roomier chambers), asked at each look.
   */
  constructor(grid: VoxelGrid | null, balance: RoomBalance, roomy: () => number = () => 1) {
    if (!(balance.cavityMm3PerAnt > 0) || !(balance.crowdingPower > 0)) {
      throw new RangeError('Bad room balance');
    }
    this.#grid = grid;
    this.#balance = balance;
    this.#roomy = roomy;
  }

  /** How many grown ants the nest has room for. */
  get room(): number {
    const grid = this.#grid;
    if (!grid) return this.#balance.maxAnts;
    const factor = this.#roomy();
    if (grid.version !== this.#version || factor !== this.#factor) {
      this.#version = grid.version;
      this.#factor = factor;
      const cavity = countCavities(grid) * grid.voxelMm ** 3 * factor;
      this.#room = Math.min(
        this.#balance.maxAnts,
        Math.floor(cavity / this.#balance.cavityMm3PerAnt),
      );
    }
    return this.#room;
  }

  /** How full the nest is with `total` grown ants (1: full; more when overfull). */
  fill(total: number): number {
    const room = this.room;
    return room > 0 ? total / room : 1;
  }

  /** The queen's laying in a nest with `total` grown ants: 1 when empty, 0 when full. */
  layingFactor(total: number): number {
    const fill = Math.min(1, Math.max(0, this.fill(total)));
    return 1 - fill ** this.#balance.crowdingPower;
  }
}

/** The grid's cells that are not soil: the nest's tunnels and chambers. */
function countCavities(grid: VoxelGrid): number {
  let cavities = 0;
  for (let cell = 0; cell < grid.cellCount; cell++) if (!grid.isSolid(cell)) cavities++;
  return cavities;
}
