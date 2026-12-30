import type { WeatherKind } from '@domain/climate/Weather';
import {
  abs,
  attribute,
  cameraPosition,
  dot,
  float,
  luminance,
  mix,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import { type Node, Vector3 } from 'three/webgpu';
import type { LeafState } from '../scene/leafYear';
import type { UndergrowthState } from '../scene/undergrowthYear';
import type { ViewFocus } from '../scene/ViewFocus';

type Num = Node<'float'>;
type Vec3 = Node<'vec3'>;
type Place = Pick<ViewFocus, 'x' | 'y' | 'z'>;

/** How hard the wind blows in each weather, 0 … 1. */
const WIND: Readonly<Record<WeatherKind, number>> = {
  clear: 0.35,
  overcast: 0.6,
  rain: 1,
  drought: 0.2,
  heat: 0.12,
  snow: 0.45,
};
/** The wind takes this long to follow the weather (s). */
const WIND_S = 6;
/** The wind's clock runs from this fast in still air to one and that much in the strongest. */
const CLOCK_FROM = 0.45;
/** A leaf trembles by this much in the strongest wind (mm). */
const FLUTTER_MM = 1.1;
/** The colours leaves turn to, brightest first (linear). */
const TURNS = [
  [0.72, 0.42, 0.05],
  [0.62, 0.2, 0.035],
  [0.3, 0.12, 0.04],
] as const;
/** A fern gone brown (linear), and the share of the autumn each takes over it. */
const WITHERED = [0.36, 0.17, 0.05] as const;
/** Leaves turn one after the other: each over this share of the autumn. */
const TURN_SOFT = 0.35;
/**
 * What stands between the camera and the place it looks at is seen through (M7-03c): inside a cone
 * this wide (its radius per mm from the camera), all but this share of its dots.
 */
const CONE = { inner: 0.08, outer: 0.16, share: 0.82 } as const;
/** Only well before the place itself, and only when the camera is this close to it (mm). */
const CONE_END = { from: 0.93, to: 0.8 } as const;
const CONE_REACH_MM = { full: 900, none: 1_500 } as const;
/**
 * An animal this near the place looked at (mm) draws the hole to itself, as wide as it needs
 * (MV-01), at this rate (a second).
 */
const GUEST = { nearMm: 260, inner: 0.2, outer: 0.3, perS: 6 } as const;

/**
 * What moves and changes the forest's plants (MR-05, ADR-0117): the wind, by the weather; the
 * autumn's colours and the fall of the leaves; and the hole through whatever covers the place the
 * player looks at. A few uniforms the plants' materials share.
 *
 * The plants' geometry carries `leaf` per vertex (`leafMarks`): x a leaf's own number, 0 for all
 * that is no leaf; y how far the strongest wind bends that point (mm).
 */
export class PlantLife {
  readonly #time = uniform(0);
  readonly #wind = uniform(WIND.clear);
  readonly #turned = uniform(0);
  readonly #fallen = uniform(0);
  readonly #flower = uniform(1);
  readonly #mushroom = uniform(1);
  readonly #fern = uniform(1);
  readonly #withered = uniform(0);
  readonly #place = uniform(new Vector3());
  readonly #cone = uniform(0);
  readonly #inner = uniform(CONE.inner);
  readonly #outer = uniform(CONE.outer);
  /** The animal last seen there, and how far the hole has gone over to it, 0 … 1. */
  readonly #guest = new Vector3();
  #given = 0;
  #target = WIND.clear;

  /** The wind's clock (s): it stands still when the player asked for less motion. */
  get seconds(): number {
    return this.#time.value;
  }

  get wind(): number {
    return this.#wind.value;
  }

  setLeaves({ turned, fallen }: LeafState): void {
    this.#turned.value = turned;
    this.#fallen.value = fallen;
  }

  setUndergrowth({ flower, mushroom, fern, withered }: UndergrowthState): void {
    this.#flower.value = flower;
    this.#mushroom.value = mushroom;
    this.#fern.value = fern;
    this.#withered.value = withered;
  }

  setWeather(weather: WeatherKind | null): void {
    this.#target = WIND[weather ?? 'clear'];
  }

  /** Once per frame; `calm`: the player asked for less motion; `guest`: an animal to be seen. */
  update(dt: number, calm: boolean, focus: ViewFocus | null, guest: Place | null = null): void {
    if (!calm) {
      const wind = this.#wind;
      wind.value += (this.#target - wind.value) * Math.min(1, dt / WIND_S);
      this.#time.value += dt * (CLOCK_FROM + wind.value);
    }
    const { full, none } = CONE_REACH_MM;
    const near = focus ? Math.min(1, Math.max(0, (none - focus.distance) / (none - full))) : 0;
    this.#cone.value = near;
    if (focus) this.#open(dt, focus, guest);
  }

  /** The hole's place and width: at `focus`, or gone over to the animal near it. */
  #open(dt: number, focus: Place, guest: Place | null): void {
    const { nearMm, inner, outer, perS } = GUEST;
    const near = guest !== null && Math.hypot(guest.x - focus.x, guest.z - focus.z) < nearMm;
    if (near) this.#guest.set(guest.x, guest.y, guest.z);
    this.#given += ((near ? 1 : 0) - this.#given) * Math.min(1, dt * perS);
    const given = this.#given;
    this.#place.value.set(focus.x, focus.y, focus.z).lerp(this.#guest, given);
    this.#inner.value = CONE.inner + (inner - CONE.inner) * given;
    this.#outer.value = CONE.outer + (outer - CONE.outer) * given;
  }

  /** Where the wind holds a vertex of a plant that carries `leaf`. */
  swaying(): Vec3 {
    const leaf = attribute('leaf', 'vec2');
    const at = positionLocal;
    const along = at.x.mul(0.006).add(at.z.mul(0.0045));
    const gust = sin(this.#time.mul(1.25).sub(along))
      .mul(0.6)
      .add(sin(this.#time.mul(2.6).sub(along.mul(2.3))).mul(0.25))
      .add(0.3);
    const bend = gust.mul(leaf.y).mul(this.#wind);
    const phase = leaf.x.mul(97);
    const tremble = this.#wind.mul(step(0.001, leaf.x)).mul(FLUTTER_MM);
    const shake = sin(this.#time.mul(6.1).add(phase)).mul(tremble);
    return at.add(
      vec3(
        bend.mul(0.8).add(shake.mul(0.5)),
        shake.sub(bend.mul(0.12)),
        bend.mul(0.55).add(sin(this.#time.mul(4.7).add(phase)).mul(tremble).mul(0.5)),
      ),
    ) as Vec3;
  }

  /** 1 where a leaf is still on its twig; `falls`: whether its kind sheds. */
  kept(falls: Num): Num {
    const own = attribute('leaf', 'vec2').x;
    // A leaf's number is above 0, so with nothing fallen all are kept.
    return float(1).sub(step(own, this.#fallen).mul(step(0.5, falls))) as Num;
  }

  /** `colour` of a leaf in the autumn, each leaf in its own time and towards its own colour. */
  autumn(colour: Vec3, falls: Num): Vec3 {
    const own = attribute('leaf', 'vec2').x;
    const [gold, rust, brown] = TURNS.map((rgb) => vec3(...rgb));
    const kind = own.mul(7.3).fract();
    const turned = mix(
      mix(gold as Vec3, rust as Vec3, smoothstep(0.35, 0.75, kind)),
      brown as Vec3,
      smoothstep(0.75, 1, kind),
    );
    const own01 = own
      .mul(3.7)
      .fract()
      .mul(1 - TURN_SOFT);
    const share = smoothstep(own01, own01.add(TURN_SOFT), this.#turned).mul(falls);
    return mix(colour, turned.mul(luminance(colour).mul(2.2).add(0.45)), share) as Vec3;
  }

  /**
   * 1 where a plant of the undergrowth stands in this season (M7-04). Its geometry carries
   * `sprout` (`PlantMesh`): x its kind (`SPROUT_KINDS`), y the plant's own number.
   */
  sprouted(): Num {
    const sprout = attribute('sprout', 'vec2');
    const share = isKind(sprout.x as Num, 0)
      .add(isKind(sprout.x as Num, 1).mul(this.#flower))
      .add(isKind(sprout.x as Num, 2).mul(this.#mushroom))
      .add(isKind(sprout.x as Num, 3).mul(this.#fern));
    return step(sprout.y, share) as Num;
  }

  /** `colour` of the undergrowth in the autumn: the ferns go brown, each in its own time. */
  withering(colour: Vec3): Vec3 {
    const sprout = attribute('sprout', 'vec2');
    const from = sprout.y.mul(1 - TURN_SOFT);
    const share = smoothstep(from, from.add(TURN_SOFT), this.#withered);
    const brown = vec3(...WITHERED).mul(luminance(colour).mul(2.2).add(0.45));
    return mix(colour, brown, share.mul(isKind(sprout.x as Num, 3))) as Vec3;
  }

  /** How much of what is drawn here is left out (0 … 1), for it hides the place looked at. */
  inTheWay(): Num {
    const line = this.#place.sub(cameraPosition);
    const from = positionWorld.sub(cameraPosition);
    const t = dot(from, line).div(dot(line, line).max(1));
    const away = from.sub(line.mul(t)).length();
    const wide = away.div(t.mul(line.length()).max(1));
    return smoothstep(this.#outer, this.#inner, wide)
      .mul(smoothstep(CONE_END.from, CONE_END.to, t))
      .mul(step(0, t))
      .mul(this.#cone)
      .mul(CONE.share) as Num;
  }
}

/** 1 where `of` is the number `kind`, else 0. */
function isKind(of: Num, kind: number): Num {
  return step(abs(of.sub(kind)), 0.5) as Num;
}
