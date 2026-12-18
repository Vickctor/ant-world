import { AUDIO_BALANCE } from '@content/balance/audio';
import type { WeatherKind } from '@domain/climate/Weather';
import type { AmbienceMix } from '../ports/AudioPort';
import type { SceneView } from '../ports/SceneViews';

const A = AUDIO_BALANCE.ambience;

/** What the garden's sound follows (M5-01): the weather, the hour, the air, the view, the camera. */
export interface AmbienceInputs {
  /** Null where there is no garden (the measurement scene): then as on a clear day. */
  readonly weather: WeatherKind | null;
  readonly minuteOfDay: number;
  readonly sunriseMin: number;
  /** 0 by day, 1 at night. */
  readonly nightness: number;
  readonly airC: number;
  readonly view: SceneView;
  /** 0 with the camera far, 1 at its closest. */
  readonly closeness: number;
}

/**
 * The garden's sound now (ADR-0084, ADR-0087): each layer 0 … 1, only short voices and rain,
 * never a constant bed under the music. A plain function, so it is easy to test.
 */
export function ambienceMix(input: AmbienceInputs): AmbienceMix {
  const kind = input.weather ?? 'clear';
  const quiet = kind === 'rain' ? A.wetQuiet : kind === 'snow' ? A.snowQuiet : 1;
  const day = 1 - input.nightness;
  return {
    rain: kind === 'rain' ? A.rain.rain : 0,
    birds: birds(input, day) * quiet,
    crickets: crickets(input) * quiet,
    rustle: rustle(input.closeness),
    muffle: input.view === 'slice' ? 1 : 0,
  };
}

/** The dawn chorus around sunrise, a few songs by day, none at night. */
function birds(input: AmbienceInputs, day: number): number {
  const fromSunrise = Math.abs(input.minuteOfDay - input.sunriseMin);
  const dawn = Math.max(0, 1 - fromSunrise / A.dawnMin);
  return Math.max(dawn * A.birdsDawn, day * A.birdsDay);
}

/** Crickets sing in the warm dark. */
function crickets(input: AmbienceInputs): number {
  if (input.airC < A.cricketsMinC) return 0;
  return input.nightness * A.crickets;
}

function rustle(closeness: number): number {
  const near = (closeness - A.rustleFrom) / (1 - A.rustleFrom);
  return Math.min(1, Math.max(0, near)) * A.rustle;
}
