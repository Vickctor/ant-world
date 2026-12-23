import {
  float,
  luminance,
  max,
  mix,
  mx_noise_float,
  positionWorld,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import { type Material, type Node, Vector3 } from 'three/webgpu';
import type { MutableSeasonKey } from '../scene/seasonLook';
import type { GrassParting } from './GrassParting';
import { createNatureMaterial, natureMapsOf } from './realistic/NatureMaterial';

/** Rime and snow (sRGB-ish linear values, a little blue). */
const FROST_COLOUR = [0.78, 0.84, 0.9] as const;
const SNOW_COLOUR = [0.86, 0.9, 0.96] as const;
/** A thin snow lies in patches about this fine (per mm), and heaps lightly (per mm). */
const SNOW_PATCHES = { perMm: 0.035, spread: 0.55 } as const;
const SNOW_HEAPS = { perMm: 0.11, shade: 0.1 } as const;
/** Full frost pales a face this much. */
const FROST_SHARE = 0.55;
/** A colour counts as a plant's green from this much more green than red or blue… */
const GREEN_FROM = 0.0;
/** …and wholly from this much. */
const GREEN_FULL = 0.1;

/**
 * The season's look on the garden (M4-01b, ADR-0079), shared by the ground, the grass and the
 * garden's props: the plants' greens turn with the season, frost pales the upward faces on a
 * cold dawn, and the snow lies white on them. A few uniforms, set a few times a second.
 */
export class SeasonLook {
  readonly #green = uniform(new Vector3(0.48, 0.62, 0.2));
  readonly #greenLum = uniform(1);
  readonly #greenShare = uniform(0);
  readonly #frost = uniform(0);
  readonly #snow = uniform(0);
  readonly #dressed = new Map<Material, Material>();

  /** The props' leaves let the light through (the medium and the high tier). */
  readonly fine: boolean;

  constructor(fine = false) {
    this.fine = fine;
  }

  /**
   * `colour` turned to the season's greens, by how much of a `plant` it is (0 … 1). Left out, its
   * own greenness tells: only for plain colours, a scan's is no guide.
   */
  plants(colour: Node<'vec3'>, plant: Node<'float'> | null = null): Node<'vec3'> {
    const greenness =
      plant ??
      smoothstep(float(GREEN_FROM), float(GREEN_FULL), colour.g.sub(max(colour.r, colour.b)));
    const turned = this.#green.mul(luminance(colour).div(this.#greenLum));
    return mix(colour, turned, greenness.mul(this.#greenShare));
  }

  /** `colour` under the frost and the snow; `up`: how much the face looks upwards, 0 … 1. */
  cover(colour: Node<'vec3'>, up: Node<'float'>): Node<'vec3'> {
    const patches = mx_noise_float(positionWorld.mul(SNOW_PATCHES.perMm)).mul(0.5).add(0.5);
    const lies = smoothstep(0.35, 0.75, up);
    // It melts away in patches: the full cover hides them, a thin one leaves them bare.
    const from = this.#snow
      .oneMinus()
      .mul(patches)
      .mul(SNOW_PATCHES.spread * 2);
    const share = smoothstep(from, from.add(0.35), this.#snow).mul(this.#snow.min(0.2).mul(5));
    const heaps = mx_noise_float(positionWorld.mul(SNOW_HEAPS.perMm)).mul(SNOW_HEAPS.shade).add(1);
    return mix(this.frost(colour, up), vec3(...SNOW_COLOUR).mul(heaps), share.mul(lies));
  }

  /** `colour` under the frost, the more the more `up` it faces (0 … 1). */
  frost(colour: Node<'vec3'>, up: Node<'float'>): Node<'vec3'> {
    const share = this.#frost.mul(FROST_SHARE).mul(smoothstep(0.2, 0.9, up));
    return mix(colour, vec3(...FROST_COLOUR), share);
  }

  /** `colour` under the snow where it lies on it (`lying` 0 … 1 of the full cover). */
  bury(colour: Node<'vec3'>, lying: Node<'float'>): Node<'vec3'> {
    return mix(colour, vec3(...SNOW_COLOUR), this.#snow.mul(lying));
  }

  /**
   * A copy of the loader's `material` in the season's look (the garden's stones, plants and
   * leaves); the same copy for the same material. A placeholder's stays as it is. `parting`: its
   * low leaves give way to an ant under them (M7-05).
   */
  dress(material: Material, parting: GrassParting | null = null): Material {
    const known = this.#dressed.get(material);
    if (known) return known;
    const maps = natureMapsOf(material);
    if (!maps) return material;
    const dressed = createNatureMaterial(maps, {
      look: this,
      fine: this.fine,
      wood: true,
      parting,
    });
    this.#dressed.set(material, dressed);
    return dressed;
  }

  /** The season's greens, the frost and the snow cover (0 … 1). */
  set(key: MutableSeasonKey, frost: number, snow: number): void {
    const [r, g, b] = key.green;
    this.#green.value.set(r, g, b);
    this.#greenLum.value = Math.max(0.05, 0.2126 * r + 0.7152 * g + 0.0722 * b);
    this.#greenShare.value = key.greenShare;
    this.#frost.value = frost;
    this.#snow.value = snow;
  }

  dispose(): void {
    for (const material of this.#dressed.values()) material.dispose();
    this.#dressed.clear();
  }
}
