import type { VoxelGrid } from '../soil/VoxelGrid';
import type { NestZones } from '../world/NestZones';
import { chamberMm3, serves, type ZoneScale } from '../world/Zone';

/** How much room the nest gives (content/balance/colony.ts COLONY_ROOM). */
export interface RoomBalance {
  /** Cavity of the nest per grown ant (mm³); the young have the brood chambers (M3-02c). */
  readonly cavityMm3PerAnt: number;
  /** …and where they only rest, packed side by side (M8-23): a rest chamber's mm³ per ant. */
  readonly restMm3PerAnt: number;
  /** The queen lays `1 − fill^power` of her eggs in a nest `fill` full. */
  readonly crowdingPower: number;
  /** Never more than this many, whatever the nest: the game's live ants (COLONY_LIMITS). */
  readonly maxAnts: number;
}

/** The nest's zones and their size, for its rest chambers. */
export interface RestChambers {
  readonly zones: Pick<NestZones, 'list' | 'version'>;
  readonly scale: ZoneScale;
}

/**
 * The room in the nest (M2-07, ADR-0041): as in life, its cavities (tunnels and chambers)
 * give the colony its room, and a crowded nest slows the queen's laying softly, long before
 * it is full, so the colony comes close to its room but does not reach it. The nest of M2 is
 * the starting one; the colony's digging (M3) makes more room. Counted from the soil again
 * whenever the soil changes.
 *
 * Every cavity counts alike, whatever it is for; a rest chamber (M8-23, ADR-0182) gives room
 * for many more on top of that, as the ants in it only stand along its walls.
 */
export class NestRoom {
  readonly #grid: VoxelGrid | null;
  readonly #balance: RoomBalance;
  readonly #roomy: () => number;
  readonly #rest: RestChambers | null;
  #version = -1;
  #zones = -1;
  #factor = 1;
  #cavityMm3 = 0;
  #room = 0;

  /**
   * `grid` null: no nest (the measurement scene), the room is the game's limit. `roomy`: how
   * many times the room its chambers give (M5-04, roomier chambers), asked at each look.
   * `rest`: the nest's zones, for its rest chambers.
   */
  constructor(
    grid: VoxelGrid | null,
    balance: RoomBalance,
    roomy: () => number = () => 1,
    rest: RestChambers | null = null,
  ) {
    if (!(balance.restMm3PerAnt > 0 && balance.restMm3PerAnt <= balance.cavityMm3PerAnt)) {
      throw new RangeError('Bad rest chamber balance');
    }
    if (!(balance.cavityMm3PerAnt > 0) || !(balance.crowdingPower > 0)) {
      throw new RangeError('Bad room balance');
    }
    this.#grid = grid;
    this.#balance = balance;
    this.#roomy = roomy;
    this.#rest = rest;
  }

  /** How many grown ants the nest has room for. */
  get room(): number {
    const grid = this.#grid;
    if (!grid) return this.#balance.maxAnts;
    const factor = this.#roomy();
    const zones = this.#rest?.zones.version ?? 0;
    const dug = grid.version !== this.#version;
    if (dug) this.#cavityMm3 = countCavities(grid) * grid.voxelMm ** 3;
    if (dug || factor !== this.#factor || zones !== this.#zones) {
      this.#version = grid.version;
      this.#factor = factor;
      this.#zones = zones;
      const ants = (this.#cavityMm3 * factor) / this.#balance.cavityMm3PerAnt;
      this.#room = Math.min(this.#balance.maxAnts, Math.floor(ants + this.extraRoom()));
    }
    return this.#room;
  }

  /** How many more ants the rest chambers hold than any other chamber of their size (M8-23). */
  extraRoom(): number {
    if (!this.#rest) return 0;
    const { zones, scale } = this.#rest;
    const { restMm3PerAnt, cavityMm3PerAnt } = this.#balance;
    let mm3 = 0;
    for (const zone of zones.list) if (serves(zone, 'rest')) mm3 += chamberMm3(zone, scale);
    return mm3 * this.#roomy() * (1 / restMm3PerAnt - 1 / cavityMm3PerAnt);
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
