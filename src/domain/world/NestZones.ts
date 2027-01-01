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
  /** A starting chamber's new purpose (M8-23); null: as it was, or the dug zone's own. */
  readonly purpose: ChamberPurpose | null;
  /** What it is being made into (M8-23); null: nothing. */
  readonly turning: ChamberPurpose | null;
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

/** Told of a zone added, once its chamber is dug, or changed. */
export type ZoneListener = (zone: Zone) => void;

const NOTHING_LEAVING: LeavingFood = { sugar: 0, protein: 0 };

/**
 * The nest's chambers with a purpose (M2-02 zones; M3-02, ADR-0055): the starting nest's from
 * the blueprint, then the chambers the colony digs where the player marked them. One list,
 * shared by everything that reads the zones; it only grows, and a zone's id is its place in
 * it, so the brood's cohorts and the queen keep naming theirs. The dug ones are saved, and what
 * the player changed on any: what a store keeps (M8-25b), and its purpose (M8-23). A changed
 * zone is a new object in the same place.
 */
export class NestZones implements Hashable {
  readonly #list: Zone[];
  readonly #base: readonly Zone[];
  readonly #added: ZoneListener[] = [];
  readonly #changed: ZoneListener[] = [];
  #turning = 0;
  #version = 0;

  constructor(
    base: readonly Zone[],
    dug: readonly SavedZone[],
    plans: readonly SavedChamberPlan[] = [],
  ) {
    this.#list = [...base];
    this.#base = base;
    for (const zone of dug) this.#push(zone);
    for (const plan of plans) this.#restore(plan);
  }

  /** Every zone, by id; the same array as zones are added. */
  get list(): readonly Zone[] {
    return this.#list;
  }

  /** Grows with every zone added or changed. */
  get version(): number {
    return this.#version;
  }

  /** How many chambers are being made into something else (M8-23). */
  get turning(): number {
    return this.#turning;
  }

  /** How many zones there are of `purpose`. */
  count(purpose: ChamberPurpose): number {
    let n = 0;
    for (const zone of this.#list) if (zone.purpose === purpose) n++;
    return n;
  }

  /** Calls `listener` with every zone added from now on. */
  listen(listener: ZoneListener): void {
    this.#added.push(listener);
  }

  /** Calls `listener` with every zone whose use changes from now on (M8-23). */
  listenChanges(listener: ZoneListener): void {
    this.#changed.push(listener);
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
    for (const listener of this.#added) listener(zone);
    return zone;
  }

  /** Store chamber `id` keeps `keeps` from now on; `leaving`: what is to be carried out of it. */
  setKeeps(id: number, keeps: StoreKeeps, leaving: LeavingFood): void {
    const zone = this.#list[id];
    if (zone?.purpose !== 'store') return;
    const { keeps: _, ...plain } = zone;
    this.#put(withLeaving(keeps === 'mixed' ? plain : { ...plain, keeps }, leaving));
  }

  /**
   * Chamber `id` is being made into one for `purpose` (M8-23), once `leaving` and the young
   * in it are carried out; its own purpose: the player thought better of it.
   */
  turn(id: number, purpose: ChamberPurpose, leaving: LeavingFood): void {
    const zone = this.#list[id];
    if (!zone) return;
    const { turning, ...plain } = zone;
    const cancelled = purpose === zone.purpose;
    this.#turning += Number(!cancelled) - Number(turning !== undefined);
    this.#put(withLeaving(cancelled ? plain : { ...plain, turning: purpose }, leaving));
    this.#tell(id);
  }

  /** Chamber `id` is empty: it is what it was being made into from now on. */
  finishTurn(id: number): void {
    const zone = this.#list[id];
    if (zone?.turning === undefined) return;
    const { x, y, radiusX, radiusY, turning } = zone;
    this.#turning--;
    this.#put({ id, purpose: turning, x, y, radiusX, radiusY });
    this.#tell(id);
  }

  /** What the player changed on the chambers, by id. */
  savePlans(): SavedChamberPlan[] {
    const plans: SavedChamberPlan[] = [];
    for (const zone of this.#list) {
      if (!this.#planned(zone)) continue;
      const { id, keeps = 'mixed', turning = null, leaving = NOTHING_LEAVING } = zone;
      const purpose = this.#repurposed(zone);
      const { sugar: sugarMg, protein: proteinMg } = leaving;
      plans.push({ zone: id, purpose, turning, keeps, sugarMg, proteinMg });
    }
    return plans;
  }

  save(): SavedZone[] {
    return (this.#list.slice(this.#base.length) as DugZone[]).map(
      ({ purpose, x, y, radiusX, radiusY }) => ({ purpose, x, y, radiusX, radiusY }),
    );
  }

  hashInto(hasher: StateHasher): void {
    const base = this.#base.length;
    hasher.uint32(this.#list.length - base);
    for (let k = base; k < this.#list.length; k++) {
      const zone = this.#list[k] as DugZone | undefined;
      if (!zone) continue;
      hasher.uint32(CHAMBER_PURPOSES.indexOf(zone.purpose));
      hasher.float64(zone.x).float64(zone.y).float64(zone.radiusX).float64(zone.radiusY);
    }
    // Only what was changed, so an untouched nest hashes as before (M8-25b).
    for (const zone of this.#list) {
      if (!this.#planned(zone)) continue;
      const { id, keeps = 'mixed', turning, leaving = NOTHING_LEAVING } = zone;
      hasher.uint32(id).uint32(STORE_KEEPS.indexOf(keeps));
      hasher.float64(leaving.sugar).float64(leaving.protein);
      hasher.uint32(placeOf(this.#repurposed(zone))).uint32(placeOf(turning ?? null));
    }
  }

  /** Whether the player changed anything on `zone` that its own saved form does not tell. */
  #planned(zone: Zone): boolean {
    const { keeps = 'mixed', turning, leaving } = zone;
    const changed = keeps !== 'mixed' || turning !== undefined || leaving !== undefined;
    return changed || this.#repurposed(zone) !== null;
  }

  /** A starting chamber's new purpose; null where it has its first one, or was dug. */
  #repurposed({ id, purpose }: Zone): ChamberPurpose | null {
    const first = this.#base[id];
    if (!first || purpose === 'founding' || first.purpose === purpose) return null;
    return purpose;
  }

  #restore({ zone: id, purpose, turning, keeps, sugarMg, proteinMg }: SavedChamberPlan): void {
    const zone = this.#list[id];
    if (!zone) return;
    if (purpose) this.#list[id] = { ...zone, purpose };
    const leaving = { sugar: sugarMg, protein: proteinMg };
    this.setKeeps(id, keeps, leaving);
    if (turning) this.turn(id, turning, leaving);
  }

  #push(saved: SavedZone): Zone {
    const zone: Zone = { id: this.#list.length, ...saved };
    this.#list.push(zone);
    return zone;
  }

  #put(zone: Zone): void {
    this.#list[zone.id] = zone;
    this.#version++;
  }

  #tell(id: number): void {
    const zone = this.#list[id];
    if (zone) for (const listener of this.#changed) listener(zone);
  }
}

/** `zone` with `leaving` still to be carried out of it, if there is any. */
function withLeaving(zone: Zone, leaving: LeavingFood): Zone {
  const { leaving: _, ...rest } = zone;
  return leaving.sugar > 0 || leaving.protein > 0 ? { ...rest, leaving } : rest;
}

/** A purpose's place for the hash, from 1; 0: none. */
function placeOf(purpose: ChamberPurpose | null): number {
  return purpose === null ? 0 : CHAMBER_PURPOSES.indexOf(purpose) + 1;
}
