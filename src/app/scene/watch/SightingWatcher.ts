import { SIGHTING_BALANCE } from '@content/balance/sightings';
import { SIGHTING_IDS, type SightingId, WATCHED_SCENES } from '@domain/progress/Sighting';
import { type PerspectiveCamera, Vector3 } from '@view3d/gfx/three';
import { Glimpses } from './Glimpses';

/** The journal's page (MV-06): what is on it, and where a new one goes. */
export interface SightingBook {
  has(id: SightingId): boolean;
  note(id: SightingId): void;
}

/** Somebody who knows what there is to be seen. */
export interface Glimpsed {
  glimpse(into: Glimpses): void;
}

/** It looks this often (s). */
const LOOKS_S = 0.12;
const { animalS, sceneS, within, seenFromMm } = SIGHTING_BALANCE;
const SCENES: ReadonlySet<SightingId> = new Set(WATCHED_SCENES);

/**
 * Notes what the player has had before their eyes (MV-06, ADR-0177): an animal or a scene on the
 * screen, near enough to be made out, for a moment. The model only learns that it was seen.
 */
export class SightingWatcher {
  readonly #sources: readonly Glimpsed[];
  readonly #glimpses = new Glimpses();
  /** How long each has been in sight without a break (s). */
  readonly #seenS = new Map<SightingId, number>();
  readonly #now = new Set<SightingId>();
  readonly #place = new Vector3();
  #sinceS = 0;

  constructor(sources: readonly Glimpsed[]) {
    this.#sources = sources;
  }

  /** Once per frame while the garden is in sight. */
  update(dt: number, camera: PerspectiveCamera, book: SightingBook): void {
    this.#sinceS += dt;
    if (this.#sinceS < LOOKS_S) return;
    this.#look(camera);
    for (const id of SIGHTING_IDS) {
      if (!this.#now.has(id) || book.has(id)) {
        this.#seenS.delete(id);
        continue;
      }
      const seenS = (this.#seenS.get(id) ?? 0) + this.#sinceS;
      this.#seenS.set(id, seenS);
      if (seenS >= (SCENES.has(id) ? sceneS : animalS)) book.note(id);
    }
    this.#sinceS = 0;
  }

  #look(camera: PerspectiveCamera): void {
    const [glimpses, now] = [this.#glimpses, this.#now];
    glimpses.clear();
    now.clear();
    for (const source of this.#sources) source.glimpse(glimpses);
    for (let k = 0; k < glimpses.count; k++) {
      const id = glimpses.idAt(k);
      if (id && !now.has(id) && this.#sees(camera, k, seenFromMm[id])) now.add(id);
    }
  }

  #sees(camera: PerspectiveCamera, k: number, fromMm: number): boolean {
    const place = this.#glimpses.placeAt(k, this.#place);
    if (place.distanceTo(camera.position) > fromMm) return false;
    place.project(camera);
    return place.z < 1 && Math.abs(place.x) < within && Math.abs(place.y) < within;
  }
}
