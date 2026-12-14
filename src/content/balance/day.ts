/**
 * The garden's day (M1-12, ADR-0030). The light always follows the clock; the ants' behaviour
 * follows it only while the player lets it (the setting), the dew always.
 */
export const DAY_BALANCE = {
  /** The garden lies in Hungary: about Budapest's latitude (degrees north). */
  latitudeDeg: 47.5,
  /**
   * Civil twilight: down to 6° under the horizon the sky still lights the garden. Between
   * +6° and −6° the day turns into night (dawn, dusk).
   */
  twilightDeg: 6,
  night: {
    /**
     * Share of the outside workers that still go out at night. Lasius niger forages at night
     * in summer too, but less (estimate).
     */
    outsideShare: 0.5,
  },
  /**
   * A midday rest in dry and hot weather: between these solar times nobody goes out, and those
   * outside go home, as in rain. Lasius niger keeps off the hot ground at midday (estimate).
   */
  middayRest: {
    fromMin: 11 * 60,
    toMin: 16 * 60,
    weather: ['drought', 'heat'],
  },
  dew: {
    /** Dew lies from this long before sunrise … */
    beforeSunriseMin: 90,
    /** … fully until this long after it, then dries off until `goneAfterSunriseMin`. */
    fullAfterSunriseMin: 60,
    goneAfterSunriseMin: 150,
    /** Only on a still night: not in rain, drought or heat. */
    weather: ['clear', 'overcast'],
    /**
     * Water an ant outside drinks from the grass in a garden hour of full dew (mg): about a
     * crop's worth (a 1 mg worker holds about 0.6 mg of water; estimate).
     */
    mgPerAntHour: 0.3,
  },
  /** How long a worker dozes in the nest at night or in the midday rest (ms, motion time). */
  dozeMs: [60_000, 180_000],
  /**
   * The debug panel's times of day (minutes): dawn at sunrise, morning this long after it, noon
   * halfway between sunrise and sunset, dusk at sunset, and midnight.
   */
  debug: { morningAfterSunriseMin: 150 },
} as const;
