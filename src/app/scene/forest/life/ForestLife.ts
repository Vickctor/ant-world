import type { WeatherKind } from '@domain/climate/Weather';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import type { Object3D } from '@view3d/gfx/three';
import { summerUndergrowth, type UndergrowthState } from '@view3d/scene/undergrowthYear';
import type { Glimpses } from '../../watch/Glimpses';
import { type AirKind, glowAt, hawkPreyAt, overAt } from './airWays';
import { type Critter, calmDown, crittersAt, isOff, startle } from './Critter';
import type { CritterPose } from './CritterPose';
import { CritterStage } from './CritterStage';
import { callAt, comeDown, nearAt } from './courting';
import { CRITTERS, type CritterKind, TRAITS } from './critterKinds';
import { critterShares } from './critterShares';
import { type BlossomFlyer, crawlerAt, flitAt, type Roamer, roamerAt } from './critterWays';
import type { Home, Homes } from './homes';
import { type Leaper, leaperAt, restOn } from './leaps';
import { noise } from './noise';

/** How long one takes to come or to go (s), and how high a flying one comes from (mm). */
const COME_S = 2;
const FROM_ABOVE_MM = 180;
/** From farther than this they are too small to be seen (mm). */
const SEEN_MM = 2_600;
/** …and those farther than this from the place looked at, and that much more by the camera's. */
const ABOUT = { mm: 700, perDistance: 2.5 } as const;
/** At rest where the player asked for less motion: this far into a flyer's cycle. */
const STILL_S = 0;
/** A swarm's middle is found this high over its place (mm). */
const SWARM_MM = 70;
/** Those of a group are this far apart in their numbers. */
const MEMBER = 37;
/** Ground bared at least this much by an ant (`GrassParting.at`) has one on it. */
const TRODDEN = 0.4;
/** The first ones' numbers must stay, or others would live in every known place. */
const SALT = { step: 31, from: 5 } as const;

/** From how near the camera looks at each (mm): the flyers are over the ground it looks at. */
const LOOK_MM = { foot: 130, leaps: 130, blossoms: 300, air: 480 } as const;

export interface SmallSpot {
  readonly x: number;
  readonly z: number;
  readonly nearMm: number;
}

/** The place looked at, and how far the camera is from it (mm). */
export interface LifeFocus {
  readonly x: number;
  readonly z: number;
  readonly distance: number;
}

/** Whether something walks at (x, z), 0 … 1. */
export type Trodden = (x: number, z: number) => number;

/**
 * The forest's small animals (M7-04, MV-03): flyers, crawlers and leapers. Only to be looked at:
 * the simulation knows nothing of them. They live where the undergrowth is drawn, and come and
 * go with it, the season, the hour and the weather; an ant or a click startles them.
 */
export class ForestLife {
  readonly #stage: CritterStage;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #trodden: Trodden;
  readonly #shares = Object.fromEntries(CRITTERS.map((kind) => [kind, 0])) as Record<
    CritterKind,
    number
  >;
  readonly #pose: CritterPose = { x: 0, y: 0, z: 0, yaw: 0, wings: 0 };
  #critters: Critter[] = [];
  /** What decides how many are about; kept, so a frame makes nothing. */
  readonly #now = {
    undergrowth: summerUndergrowth(),
    ...{ sun: 0, brightness: 1, dew: 0, wet: 0, yearDay: 190 },
    weather: null as WeatherKind | null,
  };
  /** A dragonfly that has just caught its fly (MV-06). */
  readonly #catch = { x: 0, y: 0, z: 0, seen: false };
  /** A pair of fireflies that have just met. */
  readonly #pair = { x: 0, y: 0, z: 0, seen: false };
  #seconds = 0;

  constructor(
    heightAt: (x: number, z: number) => number,
    veil: GroundVeil | null,
    trodden: Trodden = () => 0,
  ) {
    this.#heightAt = heightAt;
    this.#trodden = trodden;
    this.#stage = new CritterStage(veil);
  }

  get object(): Object3D {
    return this.#stage.object;
  }

  /** Where they are now, as cylinders a click finds (uprightPick.ts), `kindAt` by their order. */
  get cylinders(): Float64Array {
    return this.#stage.cylinders;
  }

  /** The animals of `region`, by its homes; the same ones every time. */
  settle(region: number, homes: Homes): void {
    const others = this.#critters.filter((critter) => critter.region !== region);
    const settlers = CRITTERS.flatMap((kind, k) =>
      crittersAt(kind, k * SALT.step + SALT.from, region, homes[TRAITS[kind].home]),
    );
    this.#critters = [...others, ...settlers];
  }

  /** The undergrowth of `region` goes, and they with it. */
  leave(region: number): void {
    for (const critter of this.#critters) if (critter.region === region) critter.leaving = true;
  }

  /** …or it stays after all. */
  stay(region: number): void {
    for (const critter of this.#critters) if (critter.region === region) critter.leaving = false;
  }

  /** `wet`: how wet the ground is, 0 … 1. */
  setWeather(weather: WeatherKind | null, wet = 0): void {
    this.#now.weather = weather;
    this.#now.wet = wet;
  }

  setDew(dew: number): void {
    this.#now.dew = dew;
  }

  setUndergrowth(state: UndergrowthState, yearDay = this.#now.yearDay): void {
    this.#now.undergrowth = state;
    this.#now.yearDay = yearDay;
  }

  /** The day's brightness: 1 by day, less at dusk and night. */
  setBrightness(brightness: number): void {
    this.#now.brightness = brightness;
  }

  /** The kind of the animal at cylinder `k`, or null. */
  kindAt(k: number): CritterKind | null {
    return this.#stage.at(k)?.kind ?? null;
  }

  /** Where the nearest one of `kind` to the clearing's middle is that is about now, or null. */
  find(kind: string): SmallSpot | null {
    let nearest: Critter | null = null;
    let nearestMm = Number.POSITIVE_INFINITY;
    for (const critter of this.#critters) {
      const mm = Math.hypot(critter.home.x, critter.home.z);
      if (critter.kind !== kind || critter.here < 0.5 || mm >= nearestMm) continue;
      nearest = critter;
      nearestMm = mm;
    }
    if (!nearest) return null;
    this.#place(nearest, nearest.home.seed, false);
    const { way } = TRAITS[nearest.kind];
    return { x: this.#pose.x, z: this.#pose.z, nearMm: LOOK_MM[way] };
  }

  /** Those in the garden now, for the journal (MV-06). */
  glimpse(into: Glimpses): void {
    this.#stage.glimpse(into);
    const caught = this.#catch;
    if (caught.seen) into.add('dragonflyHunt', caught.x, caught.y, caught.z);
    const pair = this.#pair;
    if (pair.seen) into.add('fireflyPair', pair.x, pair.y, pair.z);
  }

  /** The player clicked on the one at cylinder `k`: it leaps, flies up or freezes. */
  startleAt(k: number): void {
    const critter = this.#stage.at(k);
    if (critter) startle(critter, true);
  }

  /** Soft ground and flowers: the season for the small animals of the soil (M9-08). */
  get mild(): boolean {
    return this.#now.weather !== 'snow' && this.#now.undergrowth.fern > 0.2;
  }

  get blooming(): boolean {
    return this.#now.undergrowth.flower > 0.1;
  }

  get dewy(): boolean {
    return this.#now.dew > 0.15 || this.#now.weather === 'rain';
  }

  /** Which animal (x, y, z) touches, or null; it minds that: a butterfly is off at once. */
  touch(x: number, y: number, z: number): CritterKind | null {
    const critter = this.#stage.touched(x, y, z);
    if (!critter) return null;
    startle(critter, true);
    return critter.kind;
  }

  /** Once per frame; `sun` 0 … 1; `calm`: the player asked for less motion, they sit still. */
  update(dt: number, sun: number, focus: LifeFocus, calm: boolean): void {
    if (!calm) this.#seconds += dt;
    this.#now.sun = sun;
    critterShares(this.#now, this.#shares);
    this.#stage.begin();
    this.#catch.seen = false;
    this.#pair.seen = false;
    let gone = false;
    for (const critter of this.#critters) {
      this.#stir(critter, dt, calm);
      if (critter.here > 0 && isNear(critter.home, focus)) this.#draw(critter, calm);
      gone = gone || (critter.leaving && critter.here === 0);
    }
    if (gone) this.#critters = this.#critters.filter(({ leaving, here }) => !leaving || here > 0);
    this.#stage.end();
  }

  dispose(): void {
    this.#stage.dispose();
  }

  /** It comes or goes, rests, and gets over what startled it. */
  #stir(critter: Critter, dt: number, calm: boolean): void {
    const { kind, home } = critter;
    // Nothing hangs still in the air: where all is to be calm these are not about.
    const hangs = calm && (kind === 'dragonfly' || kind === 'midges');
    const share = hangs ? 0 : this.#shares[kind];
    const about = !critter.leaving && !isOff(critter) && critter.own <= share;
    const step = dt / COME_S;
    critter.here = Math.min(1, Math.max(0, critter.here + (about ? step : -step)));
    if (calm) return;
    calmDown(critter, dt);
    if (isLeaper(kind)) restOn(kind, home.seed, dt, critter);
  }

  /** All of a group, each on its own way; a click finds the group as one. */
  #draw(critter: Critter, calm: boolean): void {
    const { kind, home, here } = critter;
    const { many, way } = TRAITS[kind];
    const pose = this.#pose;
    const flies = way === 'blossoms' || way === 'air';
    const above = flies ? (1 - here) ** 2 * FROM_ABOVE_MM : 0;
    let trodden = false;
    for (let k = 0; k < many; k++) {
      const seed = home.seed + k * MEMBER;
      this.#place(critter, seed, calm);
      if (!flies) trodden ||= this.#trodden(pose.x, pose.z) > TRODDEN;
      pose.y += above;
      const glow = kind === 'firefly' ? here * this.#glow(seed, calm) : 0;
      this.#stage.put(critter, pose, here * (0.8 + 0.4 * noise(seed, 3)), glow);
    }
    // A snail minds no ant.
    if (trodden && kind !== 'snail') startle(critter, false);
    if (many === 1) this.#stage.find(critter, pose.x, pose.y, pose.z);
    else this.#stage.find(critter, home.x, home.y + (flies ? SWARM_MM : 0), home.z);
    if (here === 1) this.#act(critter);
  }

  /** What those wholly here do with another: the scenes of the small ones (MV-06). */
  #act(critter: Critter): void {
    if (critter.kind === 'dragonfly') this.#hunt(critter);
    else if (critter.kind === 'firefly') this.#court(critter);
  }

  /** The fly a dragonfly is after, and its catch. */
  #hunt({ home, lostS }: Critter): void {
    const pose = this.#pose;
    const prey = hawkPreyAt(home, home.seed, this.#seconds - lostS, pose);
    if (!prey) return;
    this.#stage.putFly(pose);
    if (prey !== 'caught') return;
    this.#catch.x = pose.x;
    this.#catch.y = pose.y;
    this.#catch.z = pose.z;
    this.#catch.seen = true;
  }

  /** The female that glows in the grass under a firefly, and whether he is with her. */
  #court({ home, lostS }: Critter): void {
    const t = this.#seconds - lostS;
    const glow = callAt(home.seed, t);
    if (glow === 0) return;
    this.#stage.putCaller(home, glow);
    if (nearAt(home.seed, t) < 1) return;
    this.#pair.x = home.x;
    this.#pair.y = home.y + 4;
    this.#pair.z = home.z;
    this.#pair.seen = true;
  }

  /** Whether bush crickets sit about now. */
  get crickets(): boolean {
    return this.#shares.bushCricket > 0.1;
  }

  #glow(seed: number, calm: boolean): number {
    return calm ? 0.8 : glowAt(seed, this.#seconds);
  }

  /** Where the one numbered `seed` is now, into `#pose`. */
  #place(critter: Critter, seed: number, calm: boolean): void {
    const { kind, home, stops, lostS } = critter;
    const pose = this.#pose;
    const t = this.#seconds - lostS;
    const { way } = TRAITS[kind];
    if (way === 'blossoms') this.#flit(kind as BlossomFlyer, stops, home, calm);
    else if (way === 'air') {
      overAt(kind as AirKind, home, seed, t, pose);
      if (kind === 'firefly') comeDown(home, nearAt(seed, t), pose);
    } else {
      if (isLeaper(kind)) leaperAt(kind, home, seed, critter, pose);
      else if (kind === 'ladybird' || kind === 'snail') crawlerAt(kind, home, seed, t, pose);
      else roamerAt(kind as Roamer, home, seed, t, pose);
      pose.y += this.#heightAt(pose.x, pose.z);
    }
  }

  /** Flying, or sitting on its own blossom with its wings half open. */
  #flit(kind: BlossomFlyer, stops: readonly Home[], home: Home, calm: boolean): void {
    const pose = this.#pose;
    if (!calm) {
      flitAt(kind, stops, home.seed, this.#seconds, pose);
      return;
    }
    flitAt(kind, stops, home.seed, STILL_S, pose);
    pose.x = home.x;
    pose.y = home.y;
    pose.z = home.z;
    pose.wings = kind === 'butterfly' ? 0.7 : 0.1;
  }
}

function isNear({ x, z }: Home, focus: LifeFocus): boolean {
  if (focus.distance > SEEN_MM) return false;
  return Math.hypot(x - focus.x, z - focus.z) < ABOUT.mm + ABOUT.perDistance * focus.distance;
}

function isLeaper(kind: CritterKind): kind is Leaper {
  return TRAITS[kind].way === 'leaps';
}
