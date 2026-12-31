import type { BirdInfo } from '@application/birdInfo';
import type {
  SightingController,
  SmallLifeFinder,
} from '@application/controllers/SightingController';
import { BIRD_BALANCE } from '@content/balance/bird';
import { FOOD_WEB_BALANCE } from '@content/balance/sightings';
import type { PeckAim } from '@domain/bird/BirdSystem';
import type { BirdAct, BirdVisit } from '@domain/bird/BirdVisit';
import type { Feather } from '@domain/bird/BirdVisits';
import type { GardenGround } from '@domain/world/GardenGround';
import { copyHash } from '@view3d/assets/bakeCopies';
import { BirdMoves } from '@view3d/bird/BirdMoves';
import { type BirdPose, standingPose } from '@view3d/bird/BirdPose';
import { BirdView } from '@view3d/bird/BirdView';
import { type BirdMoment, birdMoments, HITS } from '@view3d/bird/birdMoments';
import { FeatherView } from '@view3d/bird/FeatherView';
import { LitterScraps } from '@view3d/bird/LitterScraps';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import { type Camera, Group, Vector3 } from '@view3d/gfx/three';
import type { GuestSight } from '../animal/GuestMark';
import { PreyShown } from '../foodweb/PreyShown';
import { caterpillarShape } from '../foodweb/preyShapes';
import type { ForestLayer } from '../forest/ForestLayer';
import type { Glimpses } from '../watch/Glimpses';

/** No veil: the crowns' shade alone. */
const BARE: GroundVeil = { over: (colour) => colour };

/** What the scene knows of the bird on the clearing (MV-01). */
export interface BirdSources {
  readonly info: () => BirdInfo | null;
  /** What its peck, its deed number `act`, goes for (MV-02). */
  readonly aim: (act: number) => PeckAim | null;
  readonly feather: () => Feather | null;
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
/** The ant is in its beak between these shares of a peck. */
const HELD = { from: HITS.first, to: 0.8 } as const;
/** A caterpillar takes the rest of the peck to go down. */
const MEAL_TO = 0.97;
const { omenMs } = BIRD_BALANCE.hungry;

/**
 * The robin's visits in the garden (MV-01, ADR-0170): it takes the model's visit, and draws what
 * the bird does at the simulated time, with the grass it bends, the litter it throws up and
 * its sounds.
 */
export class BirdLayer {
  readonly object = new Group();
  readonly #view: BirdView;
  readonly #scraps: LitterScraps;
  readonly #feather: FeatherView;
  readonly #caterpillar: PreyShown;
  /** Caterpillars are about. */
  readonly #mild: () => boolean;
  readonly #tip = new Vector3();
  /** What the last peck asked about goes for, and which deed that is. */
  #aim: PeckAim | null = null;
  #aimedAct = -1;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #trunks: readonly { readonly x: number; readonly z: number }[];
  readonly #parting: GrassParting;
  readonly #smallLife: SmallLifeFinder;
  readonly #pose: BirdPose = standingPose();
  readonly #middle = new Vector3();
  readonly #goes = { x: 0, z: 0 };
  #sight: GuestSight | null = null;
  #sources: BirdSources | null = null;
  #info: BirdInfo | null = null;
  #moves: BirdMoves | null = null;
  #moments: readonly BirdMoment[] = [];
  #nextMoment = 0;
  /** What it does now; null while it flies over. */
  #acts: BirdAct | null = null;

  constructor(
    ground: GardenGround,
    forest: Pick<ForestLayer, 'parting' | 'shaded' | 'critters'>,
    blob: boolean,
  ) {
    this.#heightAt = (x, z) => ground.heightAt(x, z);
    this.#trunks = ground.forest?.trunks ?? [];
    this.#parting = forest.parting;
    this.#smallLife = (kind) => forest.critters.find(kind);
    this.#view = new BirdView(forest.shaded(BARE), blob);
    this.#scraps = new LitterScraps(this.#heightAt);
    this.#feather = new FeatherView(forest.shaded(BARE));
    this.object.name = 'BirdLayer';
    this.#caterpillar = new PreyShown(caterpillarShape(), forest.shaded(BARE));
    this.#mild = () => forest.critters.mild;
    this.object.add(this.#view.object, this.#scraps.mesh, this.#feather.mesh);
    this.object.add(this.#caterpillar.object);
  }

  /** A few times a second, in both views: whether a bird is there. */
  sync(sources: BirdSources | null): void {
    this.#sources = sources;
    if (!sources) return;
    sources.sighting.smallLife ??= this.#smallLife;
    // A visit once begun is shown to its end.
    if (!this.#info || this.#ms(sources) >= this.#info.visit.lengthMs) {
      this.#begin(sources.info());
    }
    this.#layFeather(sources.feather());
  }

  /** The bird for its mark, from its coming to its going; null with none. */
  get sight(): GuestSight | null {
    return this.#sight;
  }

  /** Once per frame while the garden is in sight. */
  update(calm: boolean): void {
    const [info, sources] = [this.#info, this.#sources];
    const ms = sources ? this.#ms(sources) : 0;
    if (info) this.#moves ??= new BirdMoves(info.visit, this.#heightAt, this.#trunks, calm);
    if (!info || !sources || !this.#moves?.isAbout(ms, omenMs)) {
      this.#rest();
      return;
    }
    const pose = this.#pose;
    if (ms < 0) this.#moves.circleAt(ms, omenMs, pose);
    else this.#act(this.#moves, sources, ms);
    this.#view.show(pose, this.#heightAt(pose.x, pose.z));
    if (ms >= 0 && this.#holds(this.#moves, ms)) this.#view.holdAnt(pose.yaw, ms / 1_000);
    this.#eat(this.#moves, info.visit, ms);
    this.#happen(sources.sighting, ms);
    this.#scraps.update(ms);
    this.#stir(ms / 1_000);
    // On its way in it is far off yet: the camera goes to where it lands.
    const act = this.#moves.actAt(Math.max(0, ms));
    if (act) this.#head(act);
    this.#acts = ms < 0 ? null : act;
    this.#middle.set(pose.x, pose.y + pose.lift, pose.z);
  }

  /** What it does at `ms` of its visit; a peck goes for what the rules say it will have. */
  #act(moves: BirdMoves, { aim }: BirdSources, ms: number): void {
    const act = moves.actAt(ms);
    const k = moves.actIndex;
    if (act?.deed !== 'peck') this.#aim = null;
    else if (k !== this.#aimedAct || shareOf(act, ms) < HITS.first) this.#aim = aim(k);
    this.#aimedAct = k;
    moves.aim = this.#aim;
    moves.poseAt(ms, this.#pose);
  }

  #holds(moves: BirdMoves, ms: number): boolean {
    const act = moves.actAt(ms);
    if (act?.deed !== 'peck' || !this.#aim?.ant) return false;
    const share = shareOf(act, ms);
    return share >= HELD.from && share < HELD.to;
  }

  /** A calm one brings up a caterpillar now and then (MV-06). */
  #eat(moves: BirdMoves, { hungry, seed }: BirdVisit, ms: number): void {
    const act = ms < 0 ? null : moves.actAt(ms);
    const share = act ? shareOf(act, ms) : 0;
    const has =
      act?.deed === 'peck' &&
      !hungry &&
      !this.#aim &&
      this.#mild() &&
      copyHash(seed % 9_973, moves.actIndex) < FOOD_WEB_BALANCE.robinShare;
    if (!has || share < HELD.from || share > MEAL_TO) {
      this.#caterpillar.hide();
      return;
    }
    const { x, y, z } = this.#view.beak(this.#tip);
    const size = 1 - 0.6 * Math.max(0, (share - HELD.to) / (MEAL_TO - HELD.to));
    this.#caterpillar.lay(x, y - 1.5, z, this.#pose.yaw + 0.3 * Math.sin(ms / 45), size, ms / 70);
  }

  /** The bird and its meal, for the journal (MV-06). */
  glimpse(into: Glimpses): void {
    const { shown } = this;
    if (!shown) return;
    into.add('robin', shown.x, shown.y + 40, shown.z);
    if (this.#caterpillar.visible) into.add('robinMeal', shown.x, shown.y + 40, shown.z);
  }

  #layFeather(feather: Feather | null): void {
    if (!feather) this.#feather.hide();
    else {
      const { x, z, yaw } = feather;
      this.#feather.lay(x, this.#heightAt(x, z), z, yaw);
    }
  }

  /** Where the bird is, or null with none in sight. */
  get shown(): Pick<BirdPose, 'x' | 'y' | 'z'> | null {
    return this.#view.object.visible ? this.#pose : null;
  }

  /** Where it goes about on the ground, or null: a cricket may sit down by it (MV-06). */
  get busy(): Pick<BirdPose, 'x' | 'y' | 'z'> | null {
    const act = this.#acts?.deed;
    return this.shown && act && act !== 'arrive' && act !== 'leave' ? this.#pose : null;
  }

  /** Whether the bird, or a feather it left, is under (ndcX, ndcY). */
  hit(camera: Camera, ndcX: number, ndcY: number): 'robin' | 'feather' | null {
    if (this.#view.hit(camera, ndcX, ndcY)) return 'robin';
    return this.#feather.hit(camera, ndcX, ndcY) ? 'feather' : null;
  }

  dispose(): void {
    this.#view.dispose();
    this.#scraps.dispose();
    this.#feather.dispose();
    this.#caterpillar.dispose();
  }

  #ms({ simMs }: BirdSources): number {
    return simMs() - (this.#info?.beganAtSimMs ?? 0);
  }

  #begin(info: BirdInfo | null): void {
    this.#info = info;
    this.#moves = null;
    this.#moments = info ? birdMoments(info.visit) : [];
    this.#nextMoment = 0;
    const [first] = info?.visit.acts ?? [];
    this.#sight = null;
    if (!info || !first) return;
    const [at, goes] = [this.#middle, this.#goes];
    this.#sight = { kind: 'robin', danger: info.visit.hungry, at, goes };
    this.#head(first);
    this.#middle.set(first.x, this.#heightAt(first.x, first.z), first.z);
  }

  /** No bird: nothing of it is left. */
  #rest(): void {
    this.#view.hide();
    this.#caterpillar.hide();
    this.#scraps.clear();
    this.#parting.still();
  }

  /** The moments since the last frame: their sounds and scraps. */
  #happen(sighting: SightingController, ms: number): void {
    for (; this.#nextMoment < this.#moments.length; this.#nextMoment++) {
      const moment = this.#moments[this.#nextMoment];
      if (!moment || moment.ms > ms) return;
      if (ms - moment.ms > STALE_MS) continue;
      const { kind } = moment;
      const { x, z } = (kind === 'peck' && moment.act === this.#aimedAct && this.#aim) || moment;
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

  /** The camera would go to where `act` is done. */
  #head({ x, z }: BirdAct): void {
    this.#goes.x = x;
    this.#goes.z = z;
  }
}

function shareOf({ startMs, endMs }: BirdAct, ms: number): number {
  return (ms - startMs) / (endMs - startMs);
}
