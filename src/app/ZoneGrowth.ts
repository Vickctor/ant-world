import type { BroodPlaces } from '@domain/labor/brain/LaborPlaces';
import type { NavSpace } from '@domain/nav/NavSpace';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { NestZones } from '@domain/world/NestZones';
import { keepsBrood, keepsStores, type Zone } from '@domain/world/Zone';
import { broodPlaces, type GrowingPlaces, zoneSpots } from './laborPlaces';

/**
 * Gives the ants the chambers the colony digs (M3-02, ADR-0055): a new zone's floor joins the
 * places they walk to, its purpose's (the store's food, the young's piles) as well as the
 * chambers they rest in. The floor is walkable only once the navigation has seen the dug
 * voxels, so a zone waits here until its floor shows; checked with the labour plan, every
 * second, and at once with nothing waiting. Digging can also take a place away: a way dug from
 * a chamber's bottom goes through its floor, so the places there are found anew (M3-02c).
 */
export class ZoneGrowth {
  readonly #places: GrowingPlaces;
  readonly #nest: NavSpace;
  readonly #grid: VoxelGrid;
  readonly #zones: NestZones;
  readonly #waiting: Zone[] = [];
  #seen: number;

  constructor(zones: NestZones, places: GrowingPlaces, nest: NavSpace, grid: VoxelGrid) {
    this.#places = places;
    this.#nest = nest;
    this.#grid = grid;
    this.#zones = zones;
    this.#seen = nest.version;
    zones.listen((zone) => this.#waiting.push(zone));
  }

  /** Zones dug whose floor the ants do not walk to yet. */
  get waiting(): number {
    return this.#waiting.length;
  }

  update(): void {
    if (this.#nest.version !== this.#seen) this.#repair();
    const waiting = this.#waiting;
    for (let k = waiting.length - 1; k >= 0; k--) {
      const zone = waiting[k];
      if (zone && this.#settle(zone)) waiting.splice(k, 1);
    }
  }

  /** Finds anew the places whose floor has been dug away. */
  #repair(): void {
    const nest = this.#nest;
    this.#seen = nest.version;
    const places = this.#places;
    prune(nest, places.home);
    prune(nest, places.store);
    for (const zone of this.#zones.list) {
      const pantry = places.pantries[zone.id];
      if (pantry && !walkable(nest, pantry)) {
        places.pantries[zone.id] = zoneSpots(nest, this.#grid, zone);
      }
      const floor = places.chambers[zone.id];
      if (floor && !walkable(nest, floor))
        places.chambers[zone.id] = zoneSpots(nest, this.#grid, zone);
      const piles = keepsBrood(zone) ? places.brood : places.rescue;
      const cells = piles[zone.id]?.cells;
      if (!cells) continue;
      if (walkable(nest, cells.egg) && walkable(nest, cells.larva) && walkable(nest, cells.pupa)) {
        continue;
      }
      piles[zone.id] = broodPlaces(nest, this.#grid, zone);
    }
  }

  /** Puts zone's floor among the places; false while it shows no floor yet. */
  #settle(zone: Zone): boolean {
    const spots = zoneSpots(this.#nest, this.#grid, zone);
    if (spots.length === 0) return false;
    // Every chamber gets the young's piles: they may be rescued into any (MS-07b).
    const piles: BroodPlaces = broodPlaces(this.#nest, this.#grid, zone);
    const { egg, larva, pupa } = piles.cells;
    if (egg.length === 0 || larva.length === 0 || pupa.length === 0) return false;
    const brood = keepsBrood(zone);
    const places = this.#places;
    places.home.push(...spots);
    if (keepsStores(zone)) places.store.push(...spots);
    while (places.brood.length <= zone.id) places.brood.push(null);
    places.brood[zone.id] = brood ? piles : null;
    while (places.rescue.length <= zone.id) places.rescue.push(null);
    places.rescue[zone.id] = brood ? null : piles;
    while (places.pantries.length <= zone.id) places.pantries.push(null);
    places.pantries[zone.id] = keepsStores(zone) ? spots : null;
    while (places.chambers.length <= zone.id) places.chambers.push(null);
    places.chambers[zone.id] = spots;
    return true;
  }
}

function walkable(nest: NavSpace, cells: readonly number[]): boolean {
  for (const cell of cells) if (!nest.isWalkable(cell)) return false;
  return true;
}

/** Takes the cells nobody can stand on any more out of `cells`, unless none would stay. */
function prune(nest: NavSpace, cells: number[]): void {
  const left = cells.filter((cell) => nest.isWalkable(cell));
  if (left.length > 0 && left.length < cells.length) cells.splice(0, cells.length, ...left);
}
