import type { DayInfo } from '@application/SimulationPort';
import type { WeatherKind } from '@domain/climate/Weather';
import { FILM } from '@view3d/gfx/filmLook';
import type { RenderQuality } from '@view3d/gfx/QualityTier';
import { SkyLight } from '@view3d/gfx/realistic/SkyLight';
import { Color, type DataTexture, Fog } from '@view3d/gfx/three';
import {
  type Daylight,
  gardenDaylight,
  type Rgb,
  type SeasonGrade,
  sliceDaylight,
} from '@view3d/scene/daylight';
import {
  CLEAR_MOOD,
  type LightingAim,
  type LightingMood,
  LightingRig,
} from '@view3d/scene/LightingRig';
import type { SceneRoot } from '@view3d/scene/SceneRoot';
import type { ViewFocus } from '@view3d/scene/ViewFocus';

const HOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hold');

export const GARDEN_HAZE = new Color(0.36, 0.42, 0.3);
const FOG_NEAR_MM = 1_500;
const FOG_FAR_MM = 14_000;
/** Out over the 20 m forest the haze moves out with the camera (M7-02c): times its distance. */
const FOG_NEAR_PER_DISTANCE = 0.8;
const FOG_FAR_PER_DISTANCE = 3;
const SLICE_BACKGROUND = new Color(0.05, 0.035, 0.025);
/** An ant's eye in the nest sees well this near, and nothing from this far (mm, M9-03). */
const DARKNESS = { color: new Color(0.012, 0.008, 0.005), near: 2, far: 46 } as const;
/** …and this share of the slice's light reaches it, more of it evenly than from the front. */
const DIM = { sun: 0.3, sky: 0.52 } as const;
/** From outside the slice there is no darkness. */
const NOWHERE_MM = 1e6;
/** The slice is lit as by a clear day's light from its own side, dimmer at night (M1-12). */
const SLICE_DAY_ELEVATION_DEG = 35;
const SLICE_DAY_AZIMUTH_DEG = 180;
/** Under the ground the light comes evenly from all sides. */
const SLICE_SOFTNESS = 0.6;
/** Seconds the haze takes to follow the light. */
const HAZE_S = 2;
/** The light is worked out again when the sun has moved this far (degrees). */
const SUN_STEP_DEG = 0.1;

/**
 * The scene's light (M1-12; M2-02b: apart from `GameScene`): the key light and the sky's fill,
 * the background and the fog, following the time of day and the weather in the garden, and a
 * clear day's light, dimmer at night, in the slice.
 */
export class SceneLight {
  readonly #rig: LightingRig;
  /** The photographed forest light (MR-01). */
  readonly #sky: SkyLight;
  readonly #gardenAim: LightingAim;
  readonly #sliceAim: LightingAim;
  /** The background and fog colour now, and where it is going (M1-12). */
  readonly #haze = GARDEN_HAZE.clone();
  readonly #hazeTarget = GARDEN_HAZE.clone();
  readonly #fog = fogOf(this.#haze);
  /** Always there in the slice, so the soil needs no second shader when an ant looks in. */
  readonly #dark = new Fog(DARKNESS.color, NOWHERE_MM, NOWHERE_MM * 2);
  /** The garden's and the slice's light, worked out again when the sun or the weather moves. */
  #daylight: Daylight = gardenDaylight(SLICE_DAY_ELEVATION_DEG, SLICE_DAY_AZIMUTH_DEG, null);
  #gardenMood: LightingMood = CLEAR_MOOD;
  #sliceMood: LightingMood = CLEAR_MOOD;
  /** The slice's light as an ant inside sees it (M9-03). */
  #insideMood: LightingMood = CLEAR_MOOD;
  #inside = false;
  #inSlice = false;
  #lightKey = Number.NaN;
  #lightWeather: WeatherKind | null = null;
  /** The season's grade the light was worked out with (M4-01b), to a hundredth. */
  #lightGrade = Number.NaN;
  #frame = 0;

  constructor(
    quality: RenderQuality,
    garden: LightingAim,
    slice: LightingAim,
    sky: DataTexture | null = null,
  ) {
    this.#sky = new SkyLight(sky);
    this.#gardenAim = garden;
    this.#sliceAim = slice;
    this.#rig = new LightingRig(
      {
        shadowMapSize: quality.shadowMapSize,
        shadowEveryNthFrame: quality.shadowEveryNthFrame,
        sky: this.#sky,
      },
      garden,
    );
  }

  get object() {
    return this.#rig.object;
  }

  /** The photographed light, come after the start. */
  showSky(root: SceneRoot, sky: DataTexture): void {
    this.#sky.show(sky);
    root.scene.environmentNode = this.#sky.node;
  }

  dispose(): void {
    this.#sky.dispose();
  }

  /** The garden's haze now: one colour, changed in place. */
  get haze(): Color {
    return this.#haze;
  }

  /** How bright the day is: 1 by day, less at dusk and night. */
  get brightness(): number {
    return this.#daylight.brightness;
  }

  /** The garden comes into view: its haze, fog and light at once. */
  enterGarden(root: SceneRoot): void {
    this.#haze.copy(this.#hazeTarget);
    root.setBackground(this.#haze);
    root.scene.fog = this.#fog;
    root.scene.environmentNode = this.#sky.node;
    this.#inSlice = false;
    this.#rig.aim(this.#gardenAim);
    this.#rig.point(this.#daylight.direction, true);
    this.#rig.setMood(this.#gardenMood);
  }

  /** The slice comes into view: its dark background. */
  enterSlice(root: SceneRoot): void {
    root.setBackground(SLICE_BACKGROUND);
    root.scene.fog = this.#dark;
    root.scene.environmentNode = this.#sky.node;
    this.#inSlice = true;
    this.#rig.aim(this.#sliceAim);
    this.#rig.setMood(this.#nestMood);
  }

  /** `inside`: seen by an ant in the nest, for whom it is dark past the next bend (M9-03). */
  darken(inside: boolean): void {
    if (inside === this.#inside) return;
    this.#inside = inside;
    if (this.#inSlice) this.#rig.setMood(this.#nestMood);
    this.#dark.near = inside ? DARKNESS.near : NOWHERE_MM;
    this.#dark.far = inside ? DARKNESS.far : NOWHERE_MM * 2;
  }

  /**
   * Works the light out again when the sun or the weather has moved, and passes it on to the
   * view in sight. True when it changed (the day's brightness with it).
   */
  sync(
    day: DayInfo | null,
    weather: WeatherKind | null,
    garden: boolean,
    season?: SeasonGrade,
  ): boolean {
    const elevation = day?.sunElevationDeg ?? SLICE_DAY_ELEVATION_DEG;
    const azimuth = day?.sunAzimuthDeg ?? SLICE_DAY_AZIMUTH_DEG;
    const key = Math.round(elevation / SUN_STEP_DEG) * 7_200 + Math.round(azimuth / SUN_STEP_DEG);
    const grade = season ? gradeKey(season) : 0;
    const changed =
      key !== this.#lightKey || weather !== this.#lightWeather || grade !== this.#lightGrade;
    if (changed) {
      this.#lightKey = key;
      this.#lightWeather = weather;
      this.#lightGrade = grade;
      this.#rework(elevation, azimuth, day, weather, season);
    }
    if (garden) {
      this.#rig.setMood(this.#gardenMood);
      this.#rig.point(this.#daylight.direction);
    } else {
      this.#rig.setMood(this.#nestMood);
    }
    return changed;
  }

  /**
   * The haze eases towards the light's (the garden in sight), and starts no nearer than the
   * camera's distance `cameraMm` asks.
   */
  fadeHaze(dt: number, cameraMm = 0): void {
    this.#haze.lerp(this.#hazeTarget, Math.min(1, (dt * (HOLD ? 8 : 1)) / HAZE_S));
    if (FILM) {
      this.#fog.near = Math.max(90, cameraMm * 0.95);
      this.#fog.far = Math.max(1_400, cameraMm * 5.2);
      return;
    }
    this.#fog.near = Math.max(FOG_NEAR_MM, cameraMm * FOG_NEAR_PER_DISTANCE);
    this.#fog.far = Math.max(FOG_FAR_MM, cameraMm * FOG_FAR_PER_DISTANCE);
  }

  /** Once per frame: the shadows, over what the camera looks at. */
  update(dt: number, focus?: ViewFocus): void {
    if (focus) this.#rig.frame(focus);
    this.#rig.update(this.#frame, dt);
    this.#frame++;
  }

  get #nestMood(): LightingMood {
    return this.#inside ? this.#insideMood : this.#sliceMood;
  }

  #rework(
    elevation: number,
    azimuth: number,
    day: DayInfo | null,
    weather: WeatherKind | null,
    season: SeasonGrade | undefined,
  ): void {
    const light = gardenDaylight(elevation, azimuth, weather, season);
    this.#daylight = light;
    this.#gardenMood = light;
    this.#hazeTarget.setRGB(...light.haze);
    const noon = gardenDaylight(SLICE_DAY_ELEVATION_DEG, SLICE_DAY_AZIMUTH_DEG, 'clear');
    const night = sliceDaylight(day?.nightness ?? 0, weather);
    this.#sliceMood = {
      sun: noon.sun * night.sun * (FILM ? 0.875 : 1),
      sunColor: tint(noon.sunColor, night.tint),
      sky: noon.sky * night.sky * (FILM ? 0.82 : 1),
      skyColor: tint(noon.skyColor, night.tint),
      groundColor: noon.groundColor,
      softness: SLICE_SOFTNESS,
    };
    const { sun, sky } = this.#sliceMood;
    this.#insideMood = { ...this.#sliceMood, sun: sun * DIM.sun, sky: sky * DIM.sky };
  }
}

/** The season's grade to a hundredth, as one number: the light is worked out again on a change. */
function gradeKey(season: SeasonGrade): number {
  const [r, g, b] = season.grade;
  return (
    ((hundredths(r) * 256 + hundredths(g)) * 256 + hundredths(b)) * 256 + hundredths(season.golden)
  );
}

function hundredths(x: number): number {
  return Math.round(x * 100);
}

function tint(a: Rgb, b: Rgb): Rgb {
  return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
}

/** A fog that keeps to `haze` as that changes in place: the constructor would copy it. */
function fogOf(haze: Color): Fog {
  const fog = new Fog(haze, FOG_NEAR_MM, FOG_FAR_MM);
  fog.color = haze;
  return fog;
}
