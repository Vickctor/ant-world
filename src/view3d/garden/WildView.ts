import type { WildInfo } from '@application/wildsInfo';
import { Group } from '../gfx/three';
import type { Ground } from './wildParts';
import { WildScenery } from './wildScenery';

/** The forest's special areas (M7-07, M7-08, ADR-0131), each built when its passage is found. */
export class WildView {
  readonly object = new Group();
  readonly #heightAt: Ground;
  readonly #places = new Map<string, WildScenery>();

  constructor(heightAt: Ground) {
    this.#heightAt = heightAt;
    this.object.name = 'SpecialAreas';
  }

  sync(places: readonly WildInfo[]): void {
    for (const place of places) {
      if (!place.found) continue;
      let scenery = this.#places.get(place.id);
      if (!scenery) {
        scenery = new WildScenery(place, this.#heightAt);
        this.#places.set(place.id, scenery);
        this.object.add(scenery.object);
      }
      scenery.sync(place);
    }
  }

  dispose(): void {
    for (const scenery of this.#places.values()) scenery.dispose();
  }
}
