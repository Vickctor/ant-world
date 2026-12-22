import type { RenderSnapshot } from '@domain/sim/RenderSnapshot';
import { SparkleView } from '@view3d/fx/SparkleView';
import type { FeedbackFeed, FeedbackRequest } from './FeedbackFeed';
import { inSlice, milkingSlots, poseOf, slotOf, trailGlows } from './feedbackPlaces';

/** How often one milking ant shows a honeydew drop (s), and how high over its body (mm). */
const DROP_EVERY_S = 1.2;
const DROP_LIFT_MM = 1.2;
/** The glint over food stands a little over the ground (mm). */
const GLINT_LIFT_MM = 1;
/** A chamber's dust: motes, their drift (mm/s), and how far before the face (mm). */
const DUST_MOTES = 12;
const DUST_DRIFT = 5;
const DUST_FRONT_MM = 0.6;
/** The light along a new trail: glows apart (mm), its speed (mm/s), how many, its lift (mm). */
const TRAIL_STEP_MM = 5;
const TRAIL_SPEED = 90;
const TRAIL_MOST = 40;
const TRAIL_LIFT_MM = 0.6;
/** Pools: the garden's lights, the slice's. */
const GARDEN_SPARKS = 64;
const SLICE_SPARKS = 32;

/** Where the scene's two views are, for the lights. */
export interface FeedbackGround {
  readonly heightAt: (x: number, z: number) => number;
  /** The slice's grid voxel (mm) and its cut face's depth in the slice's own frame (mm). */
  readonly voxelMm: number;
  readonly faceZ: number;
}

/**
 * The feedback lights in the 3D view (M5-02, ADR-0085): a pool in the garden and one in the
 * nest slice. Each frame it takes the feed's events and places their lights, and now and then
 * lifts a honeydew drop over an ant milking aphids. With the player's calm setting it puts
 * everything out.
 */
export class FeedbackFx {
  readonly garden = new SparkleView(GARDEN_SPARKS);
  readonly slice = new SparkleView(SLICE_SPARKS);
  readonly #feed: FeedbackFeed;
  readonly #ground: FeedbackGround;
  readonly #milking: Int32Array;
  readonly #pose = new Float32Array(3);
  readonly #drift = [0, 0, 0];
  #dropS = 0;

  constructor(feed: FeedbackFeed, ground: FeedbackGround, capacity: number) {
    this.#feed = feed;
    this.#ground = ground;
    this.#milking = new Int32Array(Math.max(1, capacity));
  }

  /** Whether the player asked for less motion. */
  get calm(): boolean {
    return this.#feed.calm;
  }

  /** `eye`: the camera's place in the scene (mm). */
  update(dtSeconds: number, snapshot: RenderSnapshot, eye: ArrayLike<number> | null): void {
    if (this.#feed.calm) {
      this.garden.clear();
      this.slice.clear();
      this.#feed.take();
      return;
    }
    for (const request of this.#feed.take()) this.#show(request, snapshot);
    this.#dropS += dtSeconds;
    if (this.#dropS >= DROP_EVERY_S) {
      this.#dropS = 0;
      this.#drop(snapshot);
    }
    this.garden.update(dtSeconds, eye);
    this.slice.update(dtSeconds, eye);
  }

  dispose(): void {
    this.#feed.dispose();
    this.garden.dispose();
    this.slice.dispose();
  }

  #show(request: FeedbackRequest, snapshot: RenderSnapshot): void {
    if (request.kind === 'hatch') this.#hatch(snapshot, request.antId);
    else if (request.kind === 'food') this.#glint(request.x, request.z);
    else if (request.kind === 'chamber') this.#dust(request.x, request.y);
    else this.#trail(request.points);
  }

  #glint(x: number, z: number): void {
    this.garden.spawn('glint', x, this.#ground.heightAt(x, z) + GLINT_LIFT_MM, z);
  }

  #hatch(snapshot: RenderSnapshot, antId: number): void {
    const slot = slotOf(snapshot, antId);
    if (slot < 0) return;
    const [x = 0, y = 0, z = 0] = poseOf(snapshot, slot, this.#pose);
    (inSlice(snapshot, slot) ? this.slice : this.garden).spawn('flash', x, y, z);
  }

  #dust(voxelX: number, voxelY: number): void {
    const { voxelMm, faceZ } = this.#ground;
    const x = (voxelX + 0.5) * voxelMm;
    const y = (voxelY + 0.5) * voxelMm;
    const drift = this.#drift;
    for (let i = 0; i < DUST_MOTES; i++) {
      const angle = (i / DUST_MOTES) * Math.PI * 2 + Math.random() * 0.5;
      drift[0] = Math.cos(angle) * DUST_DRIFT;
      drift[1] = Math.sin(angle) * DUST_DRIFT * 0.6;
      drift[2] = 0;
      this.slice.spawn('dust', x, y, faceZ + DUST_FRONT_MM, Math.random() * 0.25, drift);
    }
  }

  #trail(points: readonly number[]): void {
    const glows = trailGlows(points, TRAIL_STEP_MM, TRAIL_SPEED, TRAIL_MOST);
    const { heightAt } = this.#ground;
    for (let i = 0; i + 2 < glows.length; i += 3) {
      const x = glows[i] ?? 0;
      const z = glows[i + 1] ?? 0;
      this.garden.spawn('trail', x, heightAt(x, z) + TRAIL_LIFT_MM, z, glows[i + 2] ?? 0);
    }
  }

  /** One milking ant, at random, gets a drop over it. */
  #drop(snapshot: RenderSnapshot): void {
    const count = milkingSlots(snapshot, this.#milking);
    if (count === 0) return;
    const slot = this.#milking[Math.floor(Math.random() * count)] ?? 0;
    const [x = 0, y = 0, z = 0] = poseOf(snapshot, slot, this.#pose);
    this.garden.spawn('drop', x, y + DROP_LIFT_MM, z);
  }
}
