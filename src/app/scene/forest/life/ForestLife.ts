import type { WeatherKind } from '@domain/climate/Weather';
import { CritterCrowd } from '@view3d/garden/CritterCrowd';
import type { GroundVeil } from '@view3d/gfx/GardenVeil';
import { Group } from '@view3d/gfx/three';
import { UPRIGHT_FLOATS } from '@view3d/picking/uprightPick';
import { summerUndergrowth, type UndergrowthState } from '@view3d/scene/undergrowthYear';
import { butterflyShape, ladybirdShape, snailShape } from './critterShapes';
import {
  butterflyAt,
  CRITTERS,
  type CritterKind,
  type CritterPose,
  crawlerAt,
  critterShares,
  noise,
} from './critterWays';
import type { Home, Homes } from './homes';

/** The most of a kind drawn at once. */
const CAPACITY = 64;
/** The share of the homes an animal lives at. */
const LIVED_IN: Readonly<Record<CritterKind, number>> = {
  butterfly: 0.28,
  ladybird: 0.25,
  snail: 0.1,
};
/** A butterfly visits the blossoms this near its own (mm). */
const VISIT_MM = 420;
/** How long one takes to come or to go (s), and how high a butterfly comes from (mm). */
const COME_S = 2;
const FROM_ABOVE_MM = 180;
/** From farther than this they are too small to be seen (mm). */
const SEEN_MM = 2_600;
/** What a click finds them by: how far round and how high (mm). */
const REACH: Readonly<Record<CritterKind, readonly [number, number]>> = {
  butterfly: [16, 14],
  // More than its body: it is small, and walks on.
  ladybird: [10, 9],
  snail: [14, 18],
};
/** The butterflies' wings: white, brimstone, blue, copper (linear). */
const WINGS = [
  [0.75, 0.74, 0.66],
  [0.76, 0.62, 0.08],
  [0.16, 0.3, 0.72],
  [0.72, 0.24, 0.04],
] as const;
/** At rest where the player asked for less motion: this far into a butterfly's cycle. */
const STILL_S = 0;

interface Critter {
  readonly kind: CritterKind;
  readonly region: number;
  readonly home: Home;
  /** The blossoms it visits, its own first. */
  readonly stops: readonly Home[];
  /** It is about while its kind's share is at least this. */
  readonly own: number;
  /** 0 away … 1 here. */
  here: number;
  leaving: boolean;
}

/**
 * The forest's small animals (M7-04): butterflies from flower to flower in the sun, ladybirds
 * about the flowers, snails about the moss and the mushrooms. Only to be looked at: the
 * simulation knows nothing of them. They live where the undergrowth is drawn, and come and go
 * with it, the season and the weather.
 */
export class ForestLife {
  readonly object = new Group();
  /** Where they are now, as cylinders a click finds (uprightPick.ts), `kindAt` by their order. */
  readonly cylinders = new Float64Array(CAPACITY * CRITTERS.length * UPRIGHT_FLOATS);
  readonly #kinds: CritterKind[] = [];
  readonly #crowds: Readonly<Record<CritterKind, CritterCrowd>>;
  readonly #heightAt: (x: number, z: number) => number;
  readonly #shares = new Float64Array(CRITTERS.length);
  readonly #pose: CritterPose = { x: 0, y: 0, z: 0, yaw: 0, wings: 0 };
  #critters: Critter[] = [];
  /** What decides how many are about; kept, so a frame makes nothing. */
  readonly #now: {
    undergrowth: UndergrowthState;
    sun: number;
    weather: WeatherKind | null;
    dew: number;
  } = {
    undergrowth: summerUndergrowth(),
    sun: 0,
    weather: null,
    dew: 0,
  };
  #seconds = 0;

  constructor(heightAt: (x: number, z: number) => number, veil: GroundVeil | null) {
    this.object.name = 'ForestLife';
    this.#heightAt = heightAt;
    this.#crowds = {
      butterfly: new CritterCrowd(butterflyShape(), CAPACITY, veil, 0.7),
      ladybird: new CritterCrowd(ladybirdShape(), CAPACITY, veil, 0.22),
      snail: new CritterCrowd(snailShape(), CAPACITY, veil, 0.38),
    };
    for (const kind of CRITTERS) this.object.add(this.#crowds[kind].mesh);
  }

  /** The animals of `region`, by its homes; the same ones every time. */
  settle(region: number, { flowers, damp }: Homes): void {
    this.#critters = this.#critters.filter((critter) => critter.region !== region);
    this.#move('butterfly', region, flowers);
    this.#move('ladybird', region, flowers);
    this.#move('snail', region, damp);
  }

  /** The undergrowth of `region` goes, and they with it. */
  leave(region: number): void {
    for (const critter of this.#critters) if (critter.region === region) critter.leaving = true;
  }

  /** …or it stays after all. */
  stay(region: number): void {
    for (const critter of this.#critters) if (critter.region === region) critter.leaving = false;
  }

  setWeather(weather: WeatherKind | null): void {
    this.#now.weather = weather;
  }

  setDew(dew: number): void {
    this.#now.dew = dew;
  }

  setUndergrowth(state: UndergrowthState): void {
    this.#now.undergrowth = state;
  }

  /** The kind of the animal at cylinder `k`, or null. */
  kindAt(k: number): CritterKind | null {
    return this.#kinds[k] ?? null;
  }

  /** Once per frame; `sun` 0 … 1; `calm`: the player asked for less motion, they sit still. */
  update(dt: number, sun: number, distanceMm: number, calm: boolean): void {
    if (!calm) this.#seconds += dt;
    this.#now.sun = sun;
    critterShares(this.#now, this.#shares);
    for (const kind of CRITTERS) this.#crowds[kind].clear();
    this.#kinds.length = 0;
    let gone = false;
    for (const critter of this.#critters) {
      const share = this.#shares[CRITTERS.indexOf(critter.kind)] ?? 0;
      const about = !critter.leaving && critter.own <= share;
      const step = dt / COME_S;
      critter.here = Math.min(1, Math.max(0, critter.here + (about ? step : -step)));
      if (critter.here > 0 && distanceMm < SEEN_MM) this.#draw(critter, calm);
      gone = gone || (critter.leaving && critter.here === 0);
    }
    if (gone) this.#critters = this.#critters.filter(({ leaving, here }) => !leaving || here > 0);
    this.cylinders.fill(0, this.#kinds.length * UPRIGHT_FLOATS);
    for (const kind of CRITTERS) this.#crowds[kind].flush();
  }

  dispose(): void {
    for (const kind of CRITTERS) this.#crowds[kind].dispose();
  }

  #move(kind: CritterKind, region: number, homes: readonly Home[]): void {
    const salt = CRITTERS.indexOf(kind) * 31 + 5;
    for (const home of homes) {
      if (noise(home.seed, salt) >= LIVED_IN[kind]) continue;
      const near = ({ x, z }: Home) => Math.hypot(x - home.x, z - home.z) < VISIT_MM;
      const stops = kind === 'butterfly' ? [home, ...homes.filter(near)] : [home];
      const own = 0.05 + 0.95 * noise(home.seed, salt + 1);
      this.#critters.push({ kind, region, home, stops, own, here: 0, leaving: false });
    }
  }

  #draw({ kind, home, stops, here }: Critter, calm: boolean): void {
    const pose = this.#pose;
    if (kind === 'butterfly') this.#fly(stops, home, calm);
    else {
      crawlerAt(kind, home, home.seed, this.#seconds, pose);
      pose.y = this.#heightAt(pose.x, pose.z);
    }
    const above = kind === 'butterfly' ? (1 - here) ** 2 * FROM_ABOVE_MM : 0;
    const size = here * (0.8 + 0.4 * noise(home.seed, 3));
    const crowd = this.#crowds[kind];
    const at = crowd.add(pose.x, pose.y + above, pose.z, pose.yaw, size, pose.wings);
    if (at < 0) return;
    const wings = WINGS[Math.floor(noise(home.seed, 4) * WINGS.length)] ?? WINGS[0];
    crowd.tint(at, wings);
    this.#mark(kind, pose, above);
  }

  /** Flying, or sitting on its own blossom with its wings half open. */
  #fly(stops: readonly Home[], home: Home, calm: boolean): void {
    const pose = this.#pose;
    if (!calm) {
      butterflyAt(stops, home.seed, this.#seconds, pose);
      return;
    }
    butterflyAt(stops, home.seed, STILL_S, pose);
    pose.x = home.x;
    pose.y = home.y;
    pose.z = home.z;
    pose.wings = 0.7;
  }

  #mark(kind: CritterKind, { x, y, z }: CritterPose, above: number): void {
    const [radius, height] = REACH[kind];
    const o = this.#kinds.length * UPRIGHT_FLOATS;
    this.cylinders[o] = x;
    this.cylinders[o + 1] = z;
    this.cylinders[o + 2] = radius;
    this.cylinders[o + 3] = y + above - 2;
    this.cylinders[o + 4] = y + above + height;
    this.#kinds.push(kind);
  }
}
