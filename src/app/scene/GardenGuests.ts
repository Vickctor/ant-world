import type { SightingController } from '@application/controllers/SightingController';
import type { ThingKind } from '@application/controllers/ThingController';
import type { AphidsInfo } from '@application/SimulationPort';
import type { WebInfo } from '@application/webInfo';
import type { WildInfo } from '@application/wildsInfo';
import type { GardenGround } from '@domain/world/GardenGround';
import { WebView } from '@view3d/garden/WebView';
import { WildView } from '@view3d/garden/WildView';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { type Camera, Group, type PerspectiveCamera } from '@view3d/gfx/three';
import { GuestMark, type GuestSight } from './animal/GuestMark';
import { RoamerLayer, type RoamerSources } from './animal/RoamerLayer';
import { BeastLayer, type BeastSources } from './beast/BeastLayer';
import { BirdLayer, type BirdSources } from './bird/BirdLayer';
import { type FlightSources, SwarmView } from './flight/SwarmView';
import { CricketEscape } from './foodweb/CricketEscape';
import { WebCatch } from './foodweb/WebCatch';
import type { ForestLayer } from './forest/ForestLayer';
import type { ForestLife } from './forest/life/ForestLife';
import { type SightingBook, SightingWatcher } from './watch/SightingWatcher';

/** No veil: the crowns' shade alone. */
const NO_VEIL: GroundVeil = { over: (colour) => colour };

/** What the garden knows of its guests; all may be missing. */
export interface GuestSources {
  /** The web across the ants' way (M7-06). */
  readonly web?: (() => WebInfo | null) | undefined;
  /** The bird on the clearing (MV-01). */
  readonly bird?: BirdSources | undefined;
  /** Those that lie in wait for the ants, and the ladybird (MV-04). */
  readonly beasts?: BeastSources | undefined;
  /** The hedgehog or the squirrel passing through (MV-05). */
  readonly roamer?: RoamerSources | undefined;
  /** The winged ants on the mound and over it (M6-02). */
  readonly flight?: FlightSources | undefined;
  /** The journal's page of the animals watched (MV-06). */
  readonly sightings?: SightingBook | undefined;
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
  readonly #roamer: RoamerLayer;
  readonly #swarm: SwarmView;
  readonly #webCatch: WebCatch;
  readonly #cricket: CricketEscape;
  readonly #watcher: SightingWatcher;
  readonly #life: ForestLife;
  readonly #mark = new GuestMark();
  #book: SightingBook | null = null;
  #sighting: SightingController | null = null;

  /** `blob`: the animals' shadows are mere spots, where nothing else casts one. */
  constructor(ground: GardenGround, forest: ForestLayer, veil: GroundVeil, blob: boolean) {
    this.#life = forest.critters;
    const heightAt = (x: number, z: number) => ground.heightAt(x, z);
    this.#web = new WebView(heightAt);
    this.#wilds = new WildView(heightAt);
    this.#bird = new BirdLayer(ground, forest, blob);
    this.#beasts = new BeastLayer(ground, forest.shaded(veil), forest.parting, blob);
    this.#roamer = new RoamerLayer(heightAt, forest.shaded(NO_VEIL), forest.parting, blob);
    const shade = forest.shaded(NO_VEIL);
    this.#swarm = new SwarmView(ground.blueprint.entrance, heightAt, shade);
    this.#webCatch = new WebCatch(this.#web, heightAt, shade);
    this.#cricket = new CricketEscape(heightAt, shade);
    this.#watcher = new SightingWatcher([
      ...[this.#bird, this.#beasts, this.#roamer, this.#webCatch, this.#cricket],
      forest.critters,
    ]);
    this.object.name = 'GardenGuests';
    this.object.add(
      ...[this.#web.object, this.#wilds.object, this.#bird.object, this.#beasts.object],
      ...[this.#roamer.object, this.#webCatch.object, this.#cricket.object],
      this.#swarm.object,
    );
  }

  /** Where the bird is, or null with none in sight. */
  get bird(): BirdLayer['shown'] {
    return this.#bird.shown;
  }

  /** The one what hides it opens for: the bird, a big animal, or the ladybird on her stalk. */
  get seen(): { readonly x: number; readonly y: number; readonly z: number } | null {
    return this.bird ?? this.#roamer.shown ?? this.#beasts.seen;
  }

  sync(sources: GuestSources, aphids: AphidsInfo | null): void {
    const { web, wilds, bird, beasts, roamer } = sources;
    const spun = web?.() ?? null;
    this.#web.sync(spun);
    this.#webCatch.sync(spun);
    this.#book = sources.sightings ?? null;
    this.#wilds.sync(wilds?.() ?? []);
    this.#bird.sync(bird ?? null);
    this.#beasts.sync(beasts ?? null, aphids);
    this.#roamer.sync(roamer ?? null);
    this.#swarm.sync(sources.flight ?? null);
    this.#sighting = bird?.sighting ?? null;
    if (this.#sighting) this.#mark.sync(this.#sighting, this.#sight);
  }

  /** Once per frame while the garden is in sight. */
  update(dt: number, camera: PerspectiveCamera, calm: boolean, atEye: boolean): void {
    this.#bird.update(calm);
    // One animal bends the grass at a time: the bird, one that walks, one that sits.
    this.#beasts.update(dt, !this.bird && !this.#roamer.shown);
    this.#roamer.update();
    this.#swarm.update();
    const robin = this.#life.crickets ? this.#bird.busy : null;
    this.#cricket.update(dt, this.#beasts.toad ?? robin);
    this.#webCatch.update(dt);
    if (this.#book) this.#watcher.update(dt, camera, this.#book);
    if (this.#sighting) this.#mark.update(this.#sighting, this.#sight, camera, atEye);
  }

  /** The guest under (ndcX, ndcY) that has a card, or null. */
  hit(camera: Camera, ndcX: number, ndcY: number): ThingKind | null {
    const animal = this.#bird.hit(camera, ndcX, ndcY) ?? this.#roamer.hit(camera, ndcX, ndcY);
    return animal ?? this.#beasts.hit(camera, ndcX, ndcY);
  }

  dispose(): void {
    this.#web.dispose();
    this.#wilds.dispose();
    this.#bird.dispose();
    this.#beasts.dispose();
    this.#roamer.dispose();
    this.#swarm.dispose();
    this.#webCatch.dispose();
    this.#cricket.dispose();
  }

  /** The one with a mark: what is after the ants first. */
  get #sight(): GuestSight | null {
    const [bird, beast] = [this.#bird.sight, this.#beasts.sight];
    if (bird?.danger) return bird;
    return beast ?? bird ?? this.#roamer.sight;
  }
}
