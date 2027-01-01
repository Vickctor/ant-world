import type { NavSpace } from '../../nav/NavSpace';
import type { VoxelGrid } from '../../soil/VoxelGrid';
import type { NestZones } from '../../world/NestZones';
import { type ChamberPurpose, keepsBrood, serves, takesStores, type Zone } from '../../world/Zone';
import type { BroodPlaces } from '../brain/LaborPlaces';
import { broodPlaces, type GrowingPlaces, zoneSpots } from './laborPlaces';

/**
 * Gives the ants the chambers the colony digs (M3-02, ADR-0055): a new zone's floor joins the
 * places they walk to, its purpose's (the store's food, the young's piles) as well as the
 * chambers they rest in. The floor is walkable only once the navigation has seen the dug
 * voxels, so a zone waits here until its floor shows; checked with the labour plan, every
 * second, and at once with nothing waiting. Digging can also take a place away: a way dug from
 * a chamber's bottom goes through its floor, so the places there are found anew (M3-02c). A
 * chamber made into another kind (M8-23) is shared out anew among the purposes.
 */
export class ZoneGrowth {
  readonly #places: GrowingPlaces;
  readonly #nest: NavSpace;
  readonly #grid: VoxelGrid;
  readonly #zones: NestZones;
  /** Zone ids: the zone itself may change until its floor shows. */
  readonly #waiting: number[] = [];
  #seen: number;

  constructor(zones: NestZones, places: GrowingPlaces, nest: NavSpace, grid: VoxelGrid) {
    this.#places = places;
    this.#nest = nest;
    this.#grid = grid;
    this.#zones = zones;
    this.#seen = nest.version;
    zones.listen((zone) => this.#waiting.push(zone.id));
    zones.listenChanges((zone) => this.#reuse(zone));
  }

  /** Zones dug whose floor the ants do not walk to yet. */
  get waiting(): number {
    return this.#waiting.length;
  }

  update(): void {
    if (this.#nest.version !== this.#seen) this.#repair();
    const waiting = this.#waiting;
    for (let k = waiting.length - 1; k >= 0; k--) {
      const zone = this.#zones.list[waiting[k] ?? -1];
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
    prune(nest, places.rest);
    prune(nest, places.waste);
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
    // A starting chamber given a purpose (M8-23) has its floor among them already.
    for (const cell of spots) if (!places.home.includes(cell)) places.home.push(cell);
    this.#share(zone, spots);
    while (places.brood.length <= zone.id) places.brood.push(null);
    places.brood[zone.id] = brood ? piles : null;
    while (places.rescue.length <= zone.id) places.rescue.push(null);
    places.rescue[zone.id] = brood ? null : piles;
    while (places.pantries.length <= zone.id) places.pantries.push(null);
    places.pantries[zone.id] = takesStores(zone) ? spots : null;
    while (places.chambers.length <= zone.id) places.chambers.push(null);
    places.chambers[zone.id] = spots;
    return true;
  }

  /** A new chamber's floor joins what it is for. */
  #share(zone: Zone, spots: readonly number[]): void {
    const places = this.#places;
    if (takesStores(zone)) places.store.push(...spots);
    if (serves(zone, 'rest')) places.rest.push(...spots);
    if (serves(zone, 'waste')) places.waste.push(...spots);
  }

  /** `zone` is for something else now (M8-23): its floor and its piles serve that. */
  #reuse(zone: Zone): void {
    const places = this.#places;
    const floor = places.chambers[zone.id];
    if (!floor) return;
    const piles = places.brood[zone.id] ?? places.rescue[zone.id] ?? null;
    const brood = keepsBrood(zone);
    places.brood[zone.id] = brood ? piles : null;
    places.rescue[zone.id] = brood ? null : piles;
    places.pantries[zone.id] = takesStores(zone) ? floor : null;
    const stores = places.pantries.flatMap((spots) => spots ?? []);
    places.store.splice(0, places.store.length, ...(stores.length > 0 ? stores : places.home));
    this.#refill(places.rest, 'rest');
    this.#refill(places.waste, 'waste');
  }

  /** The floors of the chambers for `purpose` now, into `cells`. */
  #refill(cells: number[], purpose: ChamberPurpose): void {
    cells.length = 0;
    for (const zone of this.#zones.list) {
      if (serves(zone, purpose)) cells.push(...(this.#places.chambers[zone.id] ?? []));
    }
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
