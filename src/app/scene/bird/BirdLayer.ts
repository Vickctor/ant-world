import type { BirdInfo } from '@application/birdInfo';
import type { SightingController } from '@application/controllers/SightingController';
import type { GardenGround } from '@domain/world/GardenGround';
import { BirdMoves } from '@view3d/bird/BirdMoves';
import { type BirdPose, standingPose } from '@view3d/bird/BirdPose';
import { BirdView } from '@view3d/bird/BirdView';
import { type BirdMoment, birdMoments } from '@view3d/bird/birdMoments';
import { LitterScraps } from '@view3d/bird/LitterScraps';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import { type Camera, Group, type PerspectiveCamera, Vector3 } from '@view3d/gfx/three';

import type { ForestLayer } from '../forest/ForestLayer';

/** No veil: the crowns' shade alone. */
const BARE: GroundVeil = { over: (colour) => colour };

/** What the scene knows of the bird on the clearing (MV-01). */
export interface BirdSources {
  readonly info: () => BirdInfo | null;
  /** The simulated clock now, between two steps (ms): it stands while the game does. */
  readonly simMs: () => number;
  /** Where its mark and its sounds go. */
  readonly sighting: SightingController;
}

const SOUND_OF = { wings: 'wings', land: null, peck: 'peck', song: 'robin' } as const;
/** Moments older than this (ms of the visit) are neither heard nor seen: the picture stood. */
const STALE_MS = 400;
/** The air under the beating wings reaches the ground from this high (mm). */
const GUST_FROM_MM = 190;
/** Out of the view by this much (1 is its edge) it gets its mark. */
const EDGE = 1.02;

/**
 * The robin's visits in the garden (MV-01, ADR-0170): it takes the model's visit, and draws what
 * the bird does at the simulated time, with the grass it bends, the litter it throws up, its
 * sounds, and its mark while it is out of the view.
 */
export class BirdLayer {
  readonly object = new Group();
  readonly #view: BirdView;
  readonly #scraps: LitterScraps;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #trunks: readonly { readonly x: number; readonly z: number }[];
  readonly #parting: GrassParting;
  readonly #pose: BirdPose = standingPose();
  readonly #place = new Vector3();
  #sources: BirdSources | null = null;
  #info: BirdInfo | null = null;
  #moves: BirdMoves | null = null;
  #moments: readonly BirdMoment[] = [];
  #nextMoment = 0;
  /** The garden was drawn since the last `sync`. */
  #drawn = false;

  constructor(
    ground: GardenGround,
    forest: Pick<ForestLayer, 'parting' | 'shaded'>,
    blob: boolean,
  ) {
    this.#heightAt = (x, z) => ground.heightAt(x, z);
    this.#trunks = ground.forest?.trunks ?? [];
    this.#parting = forest.parting;
    this.#view = new BirdView(forest.shaded(BARE), blob);
    this.#scraps = new LitterScraps(this.#heightAt);
    this.object.name = 'BirdLayer';
    this.object.add(this.#view.object, this.#scraps.mesh);
  }

  /** A few times a second, in both views: whether a bird is there. */
  sync(sources: BirdSources | null): void {
    this.#sources = sources;
    if (!sources) return;
    // A visit once begun is shown to its end.
    if (!this.#info || this.#ms(sources) >= this.#info.visit.lengthMs) {
      this.#begin(sources.info());
    }
    const { sighting } = sources;
    sighting.show(this.#info ? 'robin' : null);
    // From the nest it is somewhere above.
    if (!this.#drawn && this.#info) {
      const [first] = this.#info.visit.acts;
      if (first) sighting.moveTo(first.x, first.z);
      sighting.point(0, -2, true);
    }
    this.#drawn = false;
  }

  /** Once per frame while the garden is in sight; `atEye`: from an ant's eye, with no mark. */
  update(camera: PerspectiveCamera, calm: boolean, atEye: boolean): void {
    this.#drawn = true;
    const [info, sources] = [this.#info, this.#sources];
    const ms = sources ? this.#ms(sources) : 0;
    if (!info || !sources || ms < 0 || ms >= info.visit.lengthMs) {
      this.#rest();
      return;
    }
    this.#moves ??= new BirdMoves(info.visit, this.#heightAt, this.#trunks, calm);
    const pose = this.#pose;
    this.#moves.poseAt(ms, pose);
    this.#view.show(pose, this.#heightAt(pose.x, pose.z));
    this.#happen(sources.sighting, ms);
    this.#scraps.update(ms);
    this.#stir(ms / 1_000);
    // On its way in it is far off yet: the camera goes to where it lands.
    const act = this.#moves.actAt(ms);
    if (act) sources.sighting.moveTo(act.x, act.z);
    this.#mark(sources.sighting, camera, atEye);
  }

  /** Where the bird is, or null with none in sight. */
  get shown(): Pick<BirdPose, 'x' | 'y' | 'z'> | null {
    return this.#view.object.visible ? this.#pose : null;
  }

  /** Whether the bird is under (ndcX, ndcY). */
  hit(camera: Camera, ndcX: number, ndcY: number): boolean {
    return this.#view.hit(camera, ndcX, ndcY);
  }

  dispose(): void {
    this.#view.dispose();
    this.#scraps.dispose();
  }

  #ms({ simMs }: BirdSources): number {
    return simMs() - (this.#info?.beganAtSimMs ?? 0);
  }

  #begin(info: BirdInfo | null): void {
    this.#info = info;
    this.#moves = null;
    this.#moments = info ? birdMoments(info.visit) : [];
    this.#nextMoment = 0;
  }

  /** No bird: nothing of it is left. */
  #rest(): void {
    this.#view.hide();
    this.#scraps.clear();
    this.#parting.still();
    this.#sources?.sighting.point(0, 0, false);
  }

  /** The moments since the last frame: their sounds and scraps. */
  #happen(sighting: SightingController, ms: number): void {
    for (; this.#nextMoment < this.#moments.length; this.#nextMoment++) {
      const moment = this.#moments[this.#nextMoment];
      if (!moment || moment.ms > ms) return;
      if (ms - moment.ms > STALE_MS) continue;
      const { kind, x, z } = moment;
      const sound = SOUND_OF[kind];
      if (sound) sighting.sound(sound);
      if (kind === 'peck' || kind === 'land') this.#scraps.burst(kind, moment.ms, x, z);
    }
  }

  /** The grass gives way to it, and trembles in the air of its wings. */
  #stir(seconds: number): void {
    const { x, y, z, wingLeft } = this.#pose;
    const high = y - this.#heightAt(x, z);
    const near = Math.max(0, 1 - high / GUST_FROM_MM);
    this.#parting.stir(x, z, Math.max(0, 1 - high / 25), near * wingLeft, seconds);
  }

  #mark(sighting: SightingController, camera: PerspectiveCamera, atEye: boolean): void {
    const { x, y, z, lift } = this.#pose;
    const at = this.#place.set(x, y + lift, z).applyMatrix4(camera.matrixWorldInverse);
    const behind = at.z > 0;
    at.applyMatrix4(camera.projectionMatrix);
    const [right, down] = behind ? [-at.x, at.y] : [at.x, -at.y];
    const out = behind || Math.abs(right) > EDGE || Math.abs(down) > EDGE;
    sighting.point(right, down, out && !atEye);
  }
}
