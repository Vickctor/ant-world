import type { BroodPlaces } from '@domain/labor/brain/LaborPlaces';
import type { NavSpace } from '@domain/nav/NavSpace';
import type { VoxelGrid } from '@domain/soil/VoxelGrid';
import type { NestZones } from '@domain/world/NestZones';
import type { Zone } from '@domain/world/Zone';
import { broodPlaces, type GrowingPlaces, zoneSpots } from './laborPlaces';

/**
 * Gives the ants the chambers the colony digs (M3-02, ADR-0055): a new zone's floor joins the
 * places they walk to, its purpose's (the store's food, the young's piles) as well as the
 * chambers they rest in. The floor is walkable only once the navigation has seen the dug
 * voxels, so a zone waits here until its floor shows; checked with the labour plan, every
 * second, and at once with nothing waiting.
 */
export class ZoneGrowth {
  readonly #places: GrowingPlaces;
  readonly #nest: NavSpace;
  readonly #grid: VoxelGrid;
  readonly #waiting: Zone[] = [];

  constructor(zones: NestZones, places: GrowingPlaces, nest: NavSpace, grid: VoxelGrid) {
    this.#places = places;
    this.#nest = nest;
    this.#grid = grid;
    zones.listen((zone) => this.#waiting.push(zone));
  }

  /** Zones dug whose floor the ants do not walk to yet. */
  get waiting(): number {
    return this.#waiting.length;
  }

  update(): void {
    const waiting = this.#waiting;
    for (let k = waiting.length - 1; k >= 0; k--) {
      const zone = waiting[k];
      if (zone && this.#settle(zone)) waiting.splice(k, 1);
    }
  }

  /** Puts zone's floor among the places; false while it shows no floor yet. */
  #settle(zone: Zone): boolean {
    const spots = zoneSpots(this.#nest, this.#grid, zone);
    if (spots.length === 0) return false;
    let piles: BroodPlaces | null = null;
    if (zone.purpose === 'brood') {
      piles = broodPlaces(this.#nest, this.#grid, zone);
      const { egg, larva, pupa } = piles.cells;
      if (egg.length === 0 || larva.length === 0 || pupa.length === 0) return false;
    }
    const places = this.#places;
    places.home.push(...spots);
    if (zone.purpose === 'store') places.store.push(...spots);
    while (places.brood.length <= zone.id) places.brood.push(null);
    places.brood[zone.id] = piles;
    return true;
  }
}
