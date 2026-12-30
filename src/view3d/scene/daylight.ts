import type { WeatherInfo } from '@application/SimulationPort';
import { FILM } from '../gfx/filmLook';

type WeatherKind = WeatherInfo['kind'];

export type Rgb = readonly [number, number, number];

/** How the scene is lit: the key light (sun or moon), the sky's fill and the distance's haze. */
export interface Daylight {
  /** Key light strength and colour. */
  readonly sun: number;
  readonly sunColor: Rgb;
  /** Hemisphere fill: its strength, the sky's colour and the ground's. */
  readonly sky: number;
  readonly skyColor: Rgb;
  readonly groundColor: Rgb;
  /** How evenly the sky's light comes from all sides: 0 as photographed, 1 the same all round. */
  readonly softness: number;
  /** Background and fog. */
  readonly haze: Rgb;
  /** How bright the day is, for what is drawn unlit (the horizon): 1 by day. */
  readonly brightness: number;
  /** Unit vector towards the key light (x east, y up, z south). */
  readonly direction: Rgb;
}

/** One of the day's key states, at a height of the sun (degrees). */
interface KeyState {
  readonly elevationDeg: number;
  readonly sun: number;
  readonly sunColor: Rgb;
  readonly sky: number;
  readonly skyColor: Rgb;
  readonly groundColor: Rgb;
  readonly haze: Rgb;
  readonly brightness: number;
}

/**
 * The day's six key states (docs/ASSETS.md "Fények"): night, deep twilight, sunrise, morning,
 * day and high noon. In between, the light is mixed by the sun's height. The night is moonlit
 * and blue, but the ants on the ground stay readable.
 */
const KEY_STATES: readonly KeyState[] = [
  {
    elevationDeg: -12,
    sun: 1.1,
    sunColor: [0.62, 0.72, 1],
    sky: 1.15,
    skyColor: [0.32, 0.4, 0.66],
    groundColor: [0.12, 0.1, 0.12],
    haze: [0.05, 0.07, 0.12],
    brightness: 0.22,
  },
  {
    elevationDeg: -4,
    sun: 1.1,
    sunColor: [0.7, 0.68, 0.95],
    sky: 1.15,
    skyColor: [0.45, 0.45, 0.7],
    groundColor: [0.18, 0.13, 0.13],
    haze: [0.17, 0.15, 0.23],
    brightness: 0.38,
  },
  {
    elevationDeg: 2,
    sun: 1.4,
    sunColor: [1, 0.62, 0.38],
    sky: 1.25,
    skyColor: [0.7, 0.62, 0.7],
    groundColor: [0.3, 0.22, 0.17],
    haze: [0.46, 0.36, 0.3],
    brightness: 0.7,
  },
  {
    elevationDeg: 12,
    sun: 2.1,
    sunColor: [1, 0.85, 0.66],
    sky: 1.15,
    skyColor: [0.72, 0.78, 0.9],
    groundColor: [0.34, 0.26, 0.19],
    haze: [0.38, 0.41, 0.32],
    brightness: 0.9,
  },
  {
    elevationDeg: 35,
    sun: 2.6,
    sunColor: [1, 0.95, 0.86],
    sky: 1.1,
    skyColor: [0.75, 0.82, 0.95],
    groundColor: [0.35, 0.27, 0.2],
    haze: [0.36, 0.42, 0.3],
    brightness: 1,
  },
  {
    elevationDeg: 60,
    sun: 2.75,
    sunColor: [1, 0.97, 0.92],
    sky: 1.15,
    skyColor: [0.74, 0.83, 0.97],
    groundColor: [0.36, 0.28, 0.21],
    haze: [0.37, 0.44, 0.32],
    brightness: 1,
  },
];

/** What the weather does to the light: the key light's and the fill's strength, a tint. */
interface WeatherShade {
  readonly sun: number;
  readonly sky: number;
  readonly tint: Rgb;
  /** The haze turns towards grey by this much. */
  readonly grey: number;
}

/** Grey and soft in rain, warm and hard in heat (M1-09), now as shares of the clear light. */
const WEATHER_SHADES: Readonly<Record<WeatherKind, WeatherShade>> = {
  clear: { sun: 1, sky: 1, tint: [1, 1, 1], grey: 0 },
  overcast: { sun: 0.42, sky: 1.36, tint: [0.92, 0.99, 1.14], grey: 0.35 },
  rain: { sun: 0.21, sky: 1.14, tint: [0.8, 0.9, 1.1], grey: 0.5 },
  drought: { sun: 1.1, sky: 0.95, tint: [1, 0.97, 0.91], grey: 0 },
  heat: { sun: 1.2, sky: 0.9, tint: [1, 0.93, 0.82], grey: 0.05 },
  // Snow (M4-01): grey like overcast, but the snow lightens the fill from below.
  snow: { sun: 0.35, sky: 1.4, tint: [0.95, 1, 1.1], grey: 0.55 },
};

/**
 * The light never drops below these at night, whatever the weather, so the ants on the ground
 * stay readable.
 */
const NIGHT_FLOOR = { sun: 0.6, sky: 1.2 } as const;
/**
 * The key light never comes from lower than this (degrees): a low sun lights the garden from
 * the side with long shadows, but not along the ground.
 */
const MIN_LIGHT_ELEVATION_DEG = 10;
/** The moon stands high in the south-west, fixed (degrees). */
const MOON = { elevationDeg: 50, azimuthDeg: 210 } as const;
/** Between these heights of the sun the key light passes from the sun to the moon. */
const MOON_FROM_DEG = 0;
const MOON_TO_DEG = -6;

const DEG = Math.PI / 180;

/** The season's mild colour grade and the golden hour's strength (M4-01b, ADR-0079). */
export interface SeasonGrade {
  readonly grade: Rgb;
  readonly golden: number;
}

/** The sky's light evens out under clouds, where the sun is weak, and in the night. */
const SOFTNESS = { clear: 0.15, clouded: 0.75, night: 0.7 } as const;

const NO_GRADE: SeasonGrade = { grade: [1, 1, 1], golden: 0 };

/**
 * The golden hour (M4-01b): round sunrise and sunset, a band of the sun's height warms the key
 * light, a little of the sky and the haze. Its strength follows the season's.
 */
const GOLDEN = {
  fromDeg: -2,
  peakDeg: 5,
  toDeg: 16,
  sunColor: [1, 0.62, 0.34] as Rgb,
  sun: 0.5,
  sky: 0.18,
  haze: 0.3,
} as const;

/**
 * The garden's light at a height and bearing of the sun, in a weather (M1-12, ADR-0030): the
 * key states mixed by the sun's height, the weather's shade over them, and the key light's
 * direction, from the sun by day and from the moon at night.
 */
export function gardenDaylight(
  elevationDeg: number,
  azimuthDeg: number,
  weather: WeatherKind | null,
  season: SeasonGrade = NO_GRADE,
): Daylight {
  const [low, high, t] = bracket(elevationDeg);
  const shade = WEATHER_SHADES[weather ?? 'clear'];
  const night = smoothstep(MOON_FROM_DEG, MOON_TO_DEG, elevationDeg);
  const sun = Math.max(NIGHT_FLOOR.sun, mix(low.sun, high.sun, t) * shade.sun);
  const sky = Math.max(NIGHT_FLOOR.sky, mix(low.sky, high.sky, t) * shade.sky);
  const haze = mixRgb(low.haze, high.haze, t);
  const grey = (haze[0] + haze[1] + haze[2]) / 3;
  // The golden hour shows under an open sky only, as the sun does.
  const gold = goldenAt(elevationDeg) * season.golden * Math.min(1, shade.sun);
  const sunColor = mixRgb(
    mixRgb(low.sunColor, high.sunColor, t),
    GOLDEN.sunColor,
    gold * GOLDEN.sun,
  );
  const skyColor = mixRgb(
    mixRgb(low.skyColor, high.skyColor, t),
    GOLDEN.sunColor,
    gold * GOLDEN.sky,
  );
  const hazed = mixRgb(
    mixRgb(haze, [grey, grey, grey], shade.grey),
    GOLDEN.sunColor,
    gold * GOLDEN.haze * grey,
  );
  if (FILM) return filmed();
  return plain();
  function filmed(): Daylight {
    const day = plain();
    // A lower sun, warmer and stronger against a bluer, weaker sky: longer shadows, more shape.
    return {
      ...day,
      sun: day.sun * 1.75,
      sunColor: tint(day.sunColor, [1, 0.87, 0.68]),
      sky: day.sky * 0.62,
      skyColor: tint(day.skyColor, [0.92, 0.99, 1.1]),
      softness: day.softness * 0.5,
      haze: tint(day.haze, [1.25, 1.12, 0.85]),
      direction: lightDirection(Math.min(34, elevationDeg), azimuthDeg - 38, night),
    };
  }
  function plain(): Daylight {
    return {
      sun,
      sunColor: tint(tint(sunColor, shade.tint), season.grade),
      sky,
      skyColor: tint(tint(skyColor, shade.tint), season.grade),
      groundColor: tint(mixRgb(low.groundColor, high.groundColor, t), season.grade),
      softness: Math.max(
        mix(SOFTNESS.clouded, SOFTNESS.clear, Math.min(1, shade.sun)),
        SOFTNESS.night * night,
      ),
      haze: tint(hazed, season.grade),
      brightness: mix(low.brightness, high.brightness, t) * Math.min(1, 0.6 + 0.4 * shade.sun),
      direction: lightDirection(elevationDeg, azimuthDeg, night),
    };
  }
}

/**
 * The nest slice's light (M1-12, MR-01): its own direction and strength by day; the night cools
 * it and the weather greys it, but neither may dim the tunnels' walls below 0.30, where the
 * black ants stop standing out (docs/ASSETS.md "Olvashatóság").
 */
export function sliceDaylight(
  nightness: number,
  weather: WeatherKind | null = null,
): {
  readonly sun: number;
  readonly sky: number;
  readonly tint: Rgb;
} {
  const n = Math.max(0, Math.min(1, nightness));
  const shade = WEATHER_SHADES[weather ?? 'clear'];
  const scale = SLICE.gain * (1 - SLICE.nightDim * n);
  // Clouds take the key light's place with the fill, so the walls stay as bright.
  const clouded = 1 - Math.min(1, shade.sun);
  return {
    sun: scale * (1 - SLICE.cloudedSun * clouded),
    sky: scale * (1 + SLICE.cloudedSky * clouded),
    tint: tint(
      mixRgb([1, 1, 1], SLICE.nightTint, n),
      mixRgb([1, 1, 1], shade.tint, SLICE.weatherTint),
    ),
  };
}

const SLICE = {
  gain: 1.3,
  nightDim: 0.08,
  nightTint: [0.86, 0.93, 1.12] as Rgb,
  cloudedSun: 0.35,
  cloudedSky: 0.85,
  weatherTint: 0.5,
} as const;

/** Unit vector towards the key light: the sun (kept off the ground), the moon at night. */
function lightDirection(elevationDeg: number, azimuthDeg: number, night: number): Rgb {
  const sun = unitTowards(Math.max(MIN_LIGHT_ELEVATION_DEG, elevationDeg), azimuthDeg);
  const moon = unitTowards(MOON.elevationDeg, MOON.azimuthDeg);
  const x = mix(sun[0], moon[0], night);
  const y = mix(sun[1], moon[1], night);
  const z = mix(sun[2], moon[2], night);
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

/** x east, y up, z south: north is −z. */
function unitTowards(elevationDeg: number, azimuthDeg: number): Rgb {
  const e = elevationDeg * DEG;
  const a = azimuthDeg * DEG;
  return [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)];
}

/** How golden the light is at a height of the sun, 0 … 1. */
function goldenAt(elevationDeg: number): number {
  if (elevationDeg <= GOLDEN.peakDeg)
    return smoothstep(GOLDEN.fromDeg, GOLDEN.peakDeg, elevationDeg);
  return 1 - smoothstep(GOLDEN.peakDeg, GOLDEN.toDeg, elevationDeg);
}

function bracket(elevationDeg: number): readonly [KeyState, KeyState, number] {
  const first = KEY_STATES[0] as KeyState;
  if (elevationDeg <= first.elevationDeg) return [first, first, 0];
  for (let k = 1; k < KEY_STATES.length; k++) {
    const high = KEY_STATES[k] as KeyState;
    if (elevationDeg <= high.elevationDeg) {
      const low = KEY_STATES[k - 1] as KeyState;
      return [
        low,
        high,
        (elevationDeg - low.elevationDeg) / (high.elevationDeg - low.elevationDeg),
      ];
    }
  }
  const last = KEY_STATES[KEY_STATES.length - 1] as KeyState;
  return [last, last, 0];
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

function tint(a: Rgb, b: Rgb): Rgb {
  return [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
