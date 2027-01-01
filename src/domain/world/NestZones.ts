import type { Hashable, StateHasher } from '../core/StateHasher';
import {
  CHAMBER_PURPOSES,
  type ChamberPurpose,
  type LeavingFood,
  STORE_KEEPS,
  type StoreKeeps,
  type Zone,
} from './Zone';

/** A dug zone: a chamber the player marked, never a founding one. */
type DugZone = Zone & { readonly purpose: ChamberPurpose };

/** A zone the colony dug itself (M3-02), as the save holds it; its id follows its place. */
export interface SavedZone {
  readonly purpose: ChamberPurpose;
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
}

/** What the player changed on chamber `zone` (M8-25b), as the save holds it. */
export interface SavedChamberPlan {
  readonly zone: number;
  readonly keeps: StoreKeeps;
  /** mg still to be carried out. */
  readonly sugarMg: number;
  readonly proteinMg: number;
}

/** A chamber's rectangle on the cut face (grid voxels, y up); its ellipse is the chamber. */
export interface ChamberBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Told of every zone added, once its chamber is dug. */
export type ZoneListener = (zone: Zone) => void;

/**
 * The nest's chambers with a purpose (M2-02 zones; M3-02, ADR-0055): the starting nest's from
 * the blueprint, then the chambers the colony digs where the player marked them. One list,
 * shared by everything that reads the zones; it only grows, and a zone's id is its place in
 * it, so the brood's cohorts and the queen keep naming theirs. The dug ones are saved, and what
 * the player changed on any (M8-25b): a changed zone is a new object in the same place.
 */
export class NestZones implements Hashable {
  readonly #list: Zone[];
  readonly #base: number;
  readonly #listeners: ZoneListener[] = [];
  #version = 0;

  constructor(
    base: readonly Zone[],
    dug: readonly SavedZone[],
    plans: readonly SavedChamberPlan[] = [],
  ) {
    this.#list = [...base];
    this.#base = base.length;
    for (const zone of dug) this.#push(zone);
    for (const { zone, keeps, sugarMg, proteinMg } of plans) {
      this.setKeeps(zone, keeps, { sugar: sugarMg, protein: proteinMg });
    }
  }

  /** Every zone, by id; the same array as zones are added. */
  get list(): readonly Zone[] {
    return this.#list;
  }

  /** Grows with every zone added or changed. */
  get version(): number {
    return this.#version;
  }

  /** How many zones there are of `purpose`. */
  count(purpose: ChamberPurpose): number {
    let n = 0;
    for (const zone of this.#list) if (zone.purpose === purpose) n++;
    return n;
  }

  /** Calls `listener` with every zone added from now on. */
  listen(listener: ZoneListener): void {
    this.#listeners.push(listener);
  }

  /** The chamber dug in `box` becomes a zone for `purpose`. */
  addChamber(purpose: ChamberPurpose, box: ChamberBox): Zone {
    const zone = this.#push({
      purpose,
      x: (box.x0 + box.x1) / 2,
      y: (box.y0 + box.y1) / 2,
      radiusX: (box.x1 - box.x0) / 2,
      radiusY: (box.y1 - box.y0) / 2,
    });
    this.#version++;
    for (const listener of this.#listeners) listener(zone);
    return zone;
  }

  /** Store chamber `id` keeps `keeps` from now on; `leaving`: what is to be carried out of it. */
  setKeeps(id: number, keeps: StoreKeeps, leaving: LeavingFood): void {
    const zone = this.#list[id];
    if (zone?.purpose !== 'store') return;
    const { keeps: _, leaving: __, ...plain } = zone;
    const changed = keeps === 'mixed' ? plain : { ...plain, keeps };
    const some = leaving.sugar > 0 || leaving.protein > 0;
    this.#list[id] = some ? { ...changed, leaving } : changed;
    this.#version++;
  }

  /** What the player changed on the chambers, by id. */
  savePlans(): SavedChamberPlan[] {
    const plans: SavedChamberPlan[] = [];
    for (const { id, keeps = 'mixed', leaving } of this.#list) {
      if (keeps === 'mixed' && !leaving) continue;
      const { sugar = 0, protein = 0 } = leaving ?? {};
      plans.push({ zone: id, keeps, sugarMg: sugar, proteinMg: protein });
    }
    return plans;
  }

  save(): SavedZone[] {
    return (this.#list.slice(this.#base) as DugZone[]).map(
      ({ purpose, x, y, radiusX, radiusY }) => ({ purpose, x, y, radiusX, radiusY }),
    );
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#list.length - this.#base);
    for (let k = this.#base; k < this.#list.length; k++) {
      const zone = this.#list[k] as DugZone | undefined;
      if (!zone) continue;
      hasher.uint32(CHAMBER_PURPOSES.indexOf(zone.purpose));
      hasher.float64(zone.x).float64(zone.y).float64(zone.radiusX).float64(zone.radiusY);
    }
    // Only what was changed, so an untouched nest hashes as before (M8-25b).
    for (const { id, keeps = 'mixed', leaving } of this.#list) {
      if (keeps === 'mixed' && !leaving) continue;
      hasher.uint32(id).uint32(STORE_KEEPS.indexOf(keeps));
      hasher.float64(leaving?.sugar ?? 0).float64(leaving?.protein ?? 0);
    }
  }

  #push(saved: SavedZone): Zone {
    const zone: Zone = { id: this.#list.length, ...saved };
    this.#list.push(zone);
    return zone;
  }
}
