import type { ThingKind } from '@application/controllers/ThingController';
import type { AphidsInfo } from '@application/SimulationPort';
import type { WebInfo } from '@application/webInfo';
import type { WildInfo } from '@application/wildsInfo';
import type { GardenGround } from '@domain/world/GardenGround';
import { WebView } from '@view3d/garden/WebView';
import { WildView } from '@view3d/garden/WildView';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { type Camera, Group, type PerspectiveCamera } from '@view3d/gfx/three';
import { BeastLayer, type BeastSources } from './beast/BeastLayer';
import { BirdLayer, type BirdSources } from './bird/BirdLayer';
import type { ForestLayer } from './forest/ForestLayer';

/** What the garden knows of its guests; all may be missing. */
export interface GuestSources {
  /** The web across the ants' way (M7-06). */
  readonly web?: (() => WebInfo | null) | undefined;
  /** The bird on the clearing (MV-01). */
  readonly bird?: BirdSources | undefined;
  /** Those that lie in wait for the ants, and the ladybird (MV-04). */
  readonly beasts?: BeastSources | undefined;
  /** The forest's special areas (M7-07). */
  readonly wilds?: (() => readonly WildInfo[]) | undefined;
}

/** Who comes to the garden and what they build there: the spider's web, the bird, the beasts. */
export class GardenGuests {
  readonly object = new Group();
  readonly #web: WebView;
  readonly #wilds: WildView;
  readonly #bird: BirdLayer;
  readonly #beasts: BeastLayer;

  /** `blob`: the bird's shadow is a mere spot, where nothing else casts one. */
  constructor(ground: GardenGround, forest: ForestLayer, veil: GroundVeil, blob: boolean) {
    const heightAt = (x: number, z: number) => ground.heightAt(x, z);
    this.#web = new WebView(heightAt);
    this.#wilds = new WildView(heightAt);
    this.#bird = new BirdLayer(ground, forest, blob);
    this.#beasts = new BeastLayer(heightAt, forest.shaded(veil), forest.parting);
    this.object.name = 'GardenGuests';
    this.object.add(
      ...[this.#web.object, this.#wilds.object, this.#bird.object, this.#beasts.object],
    );
  }

  /** Where the bird is, or null with none in sight. */
  get bird(): BirdLayer['shown'] {
    return this.#bird.shown;
  }

  /** The one what hides it opens for: the bird, or the ladybird on her stalk. */
  get seen(): { readonly x: number; readonly y: number; readonly z: number } | null {
    return this.bird ?? this.#beasts.ladybird;
  }

  sync({ web, wilds, bird, beasts }: GuestSources, aphids: AphidsInfo | null): void {
    this.#web.sync(web?.() ?? null);
    this.#wilds.sync(wilds?.() ?? []);
    this.#bird.sync(bird ?? null);
    this.#beasts.sync(beasts ?? null, aphids);
  }

  /** Once per frame while the garden is in sight. */
  update(dt: number, camera: PerspectiveCamera, calm: boolean, atEye: boolean): void {
    this.#bird.update(camera, calm, atEye);
    this.#beasts.update(dt);
  }

  /** The guest under (ndcX, ndcY) that has a card, or null. */
  hit(camera: Camera, ndcX: number, ndcY: number): ThingKind | null {
    return this.#bird.hit(camera, ndcX, ndcY) ?? this.#beasts.hit(camera, ndcX, ndcY);
  }

  dispose(): void {
    this.#web.dispose();
    this.#wilds.dispose();
    this.#bird.dispose();
    this.#beasts.dispose();
  }
}
