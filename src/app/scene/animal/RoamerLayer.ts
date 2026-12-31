import type { RoamerInfo } from '@application/birdInfo';
import type { SightingController } from '@application/controllers/SightingController';
import { FOOD_WEB_BALANCE } from '@content/balance/sightings';
import type { RoamAct, RoamKind, RoamVisit } from '@domain/roam/RoamVisit';
import { AnimalView } from '@view3d/animal/AnimalView';
import { HEDGEHOG_MOVES } from '@view3d/animal/hedgehogMoves';
import { HEDGEHOG_BONE } from '@view3d/animal/hedgehogShape';
import type { RoamerMoves, RoamerPose } from '@view3d/animal/moves';
import { SQUIRREL_MOVES } from '@view3d/animal/squirrelMoves';
import { copyHash } from '@view3d/assets/bakeCopies';
import { LitterScraps } from '@view3d/bird/LitterScraps';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { GrassParting } from '@view3d/gfx/GrassParting';
import { type Camera, Group, Vector3 } from '@view3d/gfx/three';
import { smoothstep } from '@view3d/shapes/noise';
import { PreyShown } from '../foodweb/PreyShown';
import { earthwormShape } from '../forest/life/groundShapes';
import type { Glimpses } from '../watch/Glimpses';
import type { GuestSight } from './GuestMark';
import { turnTo } from './SitterGuest';

/** What the scene knows of the one passing through (MV-05). */
export interface RoamerSources {
  readonly info: () => RoamerInfo | null;
  /** The simulated clock now, between two steps (ms): it stands while the game does. */
  readonly simMs: () => number;
  readonly sighting: SightingController;
}

/** What is a kind's own in the garden; mm and ms. */
interface Kind {
  readonly moves: RoamerMoves;
  /** Its nose or hands, where the litter flies up. */
  readonly aheadMm: number;
  /** As it searches the litter flies up once in so long. */
  readonly burstMs: number;
  /** How wide the grass gives way to it, times the bird's. */
  readonly wide: number;
  /** Between its fore and its hind feet: how it lies on a slope. */
  readonly footMm: number;
  readonly voice: 'snuffle' | null;
}

const KINDS: Readonly<Record<RoamKind, Kind>> = {
  hedgehog: {
    ...{ moves: HEDGEHOG_MOVES, aheadMm: 98, burstMs: 420, wide: 2.9, footMm: 45 },
    voice: 'snuffle',
  },
  squirrel: {
    ...{ moves: SQUIRREL_MOVES, aheadMm: 78, burstMs: 260, wide: 2.3, footMm: 40, voice: null },
  },
};
/** Between these shares of its search the hedgehog has a worm, and eats it from `eats` on. */
const MEAL = { from: 0.3, eats: 0.5, to: 0.92 } as const;
/** How far before its nose the worm's middle hangs, and how deep it goes in (mm); its mouth is so
 * far under the joint of its nose. */
const WORM = { outMm: 46, inMm: 48, underMm: 6 } as const;
/** It gets going, stops, and turns in so long (ms). */
const EASES_MS = 260;
const TURNS_MS = 420;

/**
 * The hedgehog and the squirrel in the garden (MV-05, ADR-0176): takes the model's visit, and
 * draws what the animal does at the simulated time, with the grass it treads, the litter it throws
 * up and its sounds.
 */
export class RoamerLayer {
  readonly object = new Group();
  readonly #views = new Map<RoamKind, AnimalView>();
  readonly #scraps: LitterScraps;
  readonly #worm: PreyShown;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #parting: Pick<GrassParting, 'stir'>;
  readonly #veil: GroundVeil;
  readonly #blob: boolean;
  readonly #pose: RoamerPose = { s: 0, deed: { search: 0, sit: 0 }, pace: 0, goneMm: 0 };
  readonly #at = { x: 0, y: 0, z: 0 };
  readonly #nose = new Vector3();
  readonly #goes = { x: 0, z: 0 };
  #sources: RoamerSources | null = null;
  #info: RoamerInfo | null = null;
  #sight: GuestSight | null = null;
  #burst = -1;

  constructor(
    heightAt: (x: number, z: number) => number,
    veil: GroundVeil,
    parting: Pick<GrassParting, 'stir'>,
    blob: boolean,
  ) {
    this.#heightAt = heightAt;
    this.#veil = veil;
    this.#parting = parting;
    this.#blob = blob;
    this.#scraps = new LitterScraps(heightAt);
    this.object.name = 'RoamerLayer';
    this.#worm = new PreyShown(earthwormShape(), veil, 0.42);
    this.object.add(this.#scraps.mesh, this.#worm.object);
  }

  /** A few times a second, in both views: whether one is there. */
  sync(sources: RoamerSources | null): void {
    this.#sources = sources;
    if (!sources) return;
    // A visit once begun is shown to its end.
    if (this.#info && this.#ms(sources) < this.#info.visit.lengthMs) return;
    this.#info = sources.info();
    const { visit } = this.#info ?? {};
    this.#sight = null;
    if (!visit) return;
    this.#sight = { kind: visit.kind, danger: false, at: this.#at, goes: this.#goes };
    this.#lay(visit, Math.max(0, this.#ms(sources)));
  }

  /** The one that is there, for its mark; null with none. */
  get sight(): GuestSight | null {
    return this.#sight;
  }

  /** Where it is, or null with none in sight. */
  get shown(): { readonly x: number; readonly y: number; readonly z: number } | null {
    const visit = this.#info?.visit;
    return visit && this.#views.get(visit.kind)?.object.visible ? this.#at : null;
  }

  /** Once per frame while the garden is in sight. */
  update(): void {
    const [sources, info] = [this.#sources, this.#info];
    const ms = sources ? this.#ms(sources) : 0;
    if (!sources || !info || ms < 0 || ms >= info.visit.lengthMs) {
      if (info && ms >= info.visit.lengthMs) this.#leave();
      for (const view of this.#views.values()) view.hide();
      this.#scraps.clear();
      this.#worm.hide();
      return;
    }
    const { visit } = info;
    const act = this.#lay(visit, ms);
    this.#stand(this.#viewOf(visit.kind), KINDS[visit.kind], yawAt(visit, ms));
    if (act?.deed === 'search') this.#search(sources.sighting, visit.kind, act, ms);
    this.#eat(visit, act, ms);
    this.#scraps.update(ms);
    this.#parting.stir(this.#at.x, this.#at.z, 1, 0, ms / 1_000, KINDS[visit.kind].wide);
  }

  /** The kind under (ndcX, ndcY), or null. */
  hit(camera: Camera, ndcX: number, ndcY: number): RoamKind | null {
    for (const [kind, view] of this.#views) if (view.hit(camera, ndcX, ndcY)) return kind;
    return null;
  }

  dispose(): void {
    for (const view of this.#views.values()) view.dispose();
    this.#scraps.dispose();
    this.#worm.dispose();
  }

  /** The visit is over. */
  #leave(): void {
    this.#info = null;
    this.#sight = null;
  }

  #ms({ simMs }: RoamerSources): number {
    return simMs() - (this.#info?.beganAtSimMs ?? 0);
  }

  /** Made when the first of its kind comes. */
  #viewOf(kind: RoamKind): AnimalView {
    const made = this.#views.get(kind);
    if (made) return made;
    const view = new AnimalView(KINDS[kind].moves.shape, this.#veil, this.#blob);
    this.#views.set(kind, view);
    this.object.add(view.object);
    return view;
  }

  /** Works out where it is and what it does at `ms` of its visit. */
  #lay({ acts }: RoamVisit, ms: number): RoamAct | null {
    const act = acts.find(({ endMs }) => ms < endMs);
    if (!act) return null;
    const { deed, startMs, endMs, x, z, fromX, fromZ } = act;
    const share = Math.max(0, ms - startMs) / Math.max(1, endMs - startMs);
    const eased = smoothstep(startMs, startMs + EASES_MS, ms);
    const does = eased * (1 - smoothstep(endMs - EASES_MS, endMs, ms));
    const pose = this.#pose;
    pose.s = ms / 1_000;
    pose.pace = deed === 'go' ? does : 0;
    pose.goneMm = deed === 'go' ? Math.hypot(x - fromX, z - fromZ) * share : 0;
    pose.deed.search = deed === 'search' ? does : 0;
    pose.deed.sit = deed === 'sit' ? does : 0;
    this.#at.x = fromX + (x - fromX) * share;
    this.#at.z = fromZ + (z - fromZ) * share;
    this.#at.y = this.#heightAt(this.#at.x, this.#at.z);
    // The camera goes ahead of it, but never after it into the thicket.
    const leaves = act === acts.at(-1);
    this.#goes.x = leaves ? this.#at.x : x;
    this.#goes.z = leaves ? this.#at.z : z;
    return act;
  }

  #stand(view: AnimalView, { moves, footMm }: Kind, yaw: number): void {
    const { x, y, z } = this.#at;
    const [dx, dz] = [Math.sin(yaw) * footMm, Math.cos(yaw) * footMm];
    const rise = this.#heightAt(x + dx, z + dz) - this.#heightAt(x - dx, z - dz);
    const lift = moves.liftAt(this.#pose);
    view.stand(x, y + lift, z, yaw, y, -Math.atan2(rise, 2 * footMm));
    moves.lay(view.rig, this.#pose);
  }

  /** The litter flies up before it, and rustles. */
  #search(sighting: SightingController, kind: RoamKind, act: RoamAct, ms: number): void {
    const { aheadMm, burstMs, voice } = KINDS[kind];
    const burst = Math.floor(ms / burstMs);
    if (burst === this.#burst || ms - act.startMs < EASES_MS) return;
    this.#burst = burst;
    const yaw = Math.atan2(act.fromX - this.#from(act).x, act.fromZ - this.#from(act).z);
    const [x, z] = [act.x + Math.sin(yaw) * aheadMm, act.z + Math.cos(yaw) * aheadMm];
    this.#scraps.burst('land', ms, x, z);
    sighting.sound('rustle');
    if (voice && burst % 3 === 0) sighting.sound(voice);
  }

  /** The hedgehog pulls an earthworm out of the ground and eats it (MV-06). */
  #eat({ kind, seed, acts }: RoamVisit, act: RoamAct | null, ms: number): void {
    const has =
      kind === 'hedgehog' &&
      act?.deed === 'search' &&
      copyHash(seed % 9_973, acts.indexOf(act)) < FOOD_WEB_BALANCE.wormShare;
    const share = has ? (ms - act.startMs) / (act.endMs - act.startMs) : 0;
    if (!has || share < MEAL.from || share > MEAL.to) {
      this.#worm.hide();
      return;
    }
    // It hangs out of the mouth, and slips in at its whole length.
    const { outMm, inMm, underMm } = WORM;
    const tugs = 2.5 * Math.sin(ms / 90);
    const mm = outMm - tugs - (outMm + inMm) * smoothstep(MEAL.eats, MEAL.to, share);
    const yaw = yawAt({ acts }, ms);
    const nose = this.#viewOf(kind).rig.bone(HEDGEHOG_BONE.nose).getWorldPosition(this.#nose);
    const [x, z] = [nose.x + Math.sin(yaw) * mm, nose.z + Math.cos(yaw) * mm];
    this.#worm.lay(x, nose.y - underMm, z, Math.PI / 2 - yaw, 1, ms / 120);
  }

  /** It and its meal, for the journal (MV-06). */
  glimpse(into: Glimpses): void {
    const [kind, shown] = [this.#info?.visit.kind, this.shown];
    if (!kind || !shown) return;
    into.add(kind, shown.x, shown.y + 30, shown.z);
    if (this.#worm.visible) into.add('hedgehogMeal', shown.x, shown.y + 30, shown.z);
  }

  /** Where it came to `act`'s place from. */
  #from(act: RoamAct): { readonly x: number; readonly z: number } {
    const acts = this.#info?.visit.acts ?? [];
    const before = acts.findLast(({ deed, endMs }) => deed === 'go' && endMs <= act.startMs);
    return before ? { x: before.fromX, z: before.fromZ } : { x: act.x, z: act.z - 1 };
  }
}

/** The way it faces at `ms`: along its last walk, turning into the next. */
export function yawAt({ acts }: Pick<RoamVisit, 'acts'>, ms: number): number {
  let [yaw, last] = [0, 0];
  let begun = Number.NEGATIVE_INFINITY;
  let first = true;
  for (const { deed, startMs, x, z, fromX, fromZ } of acts) {
    if (startMs > ms && !first) break;
    if (deed !== 'go') continue;
    last = first ? Math.atan2(x - fromX, z - fromZ) : yaw;
    yaw = Math.atan2(x - fromX, z - fromZ);
    begun = startMs;
    first = false;
  }
  return turnTo(last, yaw, smoothstep(begun, begun + TURNS_MS, ms));
}
