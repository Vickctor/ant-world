import type { ChamberWarmth } from '../climate/ChamberWarmth';
import { activityAt, type ColdBalance } from '../climate/Cold';
import { type SnowBalance, snowPace } from '../climate/SnowCover';
import { eased, UNSKILLED } from '../projects/antSkills';
import type { SimState } from '../sim/SimState';

/** What the weather's pace answers to; any part may be missing (tests, the measurement scene). */
export interface WeatherPaceParts {
  /** The snow on the ground (M4-01b). */
  readonly snow: SnowBalance | null;
  /** The chambers' and the air's temperature, and what the cold does (M4-02). */
  readonly warmth: ChamberWarmth | null;
  readonly cold: ColdBalance | null;
}

/**
 * How the weather slows the ants (M4-01b, M4-02, ADR-0080): outside, the snow on the ground and
 * the cold air; inside, the warmest chamber's temperature, where the colony keeps together in
 * the cold. Below the owner's 5 °C nobody goes out. The same for the walking ants and the
 * time-away labour; a function of the garden's time and the saved snow, so both agree.
 */
export class WeatherPace {
  readonly #parts: WeatherPaceParts;

  constructor(parts: WeatherPaceParts) {
    this.#parts = parts;
  }

  /** How fast the ants walk outside now, 0 … 1 (the hungry's pace aside). */
  outdoor(state: SimState): number {
    const { snow, cold } = this.#parts;
    const onSnow = snow && state.moisture ? snowPace(state.moisture.snowMm, snow) : 1;
    const warmth = this.#read(state);
    const pace = warmth && cold ? onSnow * activityAt(warmth.airC, cold) : onSnow;
    // Warm muscles ease it (M5-04b), but nobody stirs where the cold stops them all.
    const { cold: felt } = state.colony?.projects.skills ?? UNSKILLED;
    return pace > 0 ? eased(pace, felt) : 0;
  }

  /** How fast the ants move in the nest now, 0 … 1. */
  indoor(state: SimState): number {
    const { cold } = this.#parts;
    const warmth = this.#read(state);
    return warmth && cold ? activityAt(warmth.warmestC, cold) : 1;
  }

  /** Whether the air is too cold for anyone to go out (M4-02, the owner's 5 °C). */
  tooColdOut(state: SimState): boolean {
    const { cold } = this.#parts;
    const warmth = this.#read(state);
    return warmth !== null && cold !== null && warmth.airC < cold.outdoorStopBelowC;
  }

  /** The chambers and the air brought to now; null without a garden's weather. */
  #read(state: SimState): ChamberWarmth | null {
    const { warmth } = this.#parts;
    if (!warmth || !state.weather) return null;
    return warmth.read(state.clock.worldMs, state.weather.kind);
  }
}
