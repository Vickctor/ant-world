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
    /**
     * … fully until this long after it, then dries off until `goneAfterSunriseMin`. Since
     * M5-02d half an hour longer (90 and 180, before 60 and 150): more dew to drink.
     */
    fullAfterSunriseMin: 90,
    goneAfterSunriseMin: 180,
    /**
     * How much dew each night leaves (M5-02d, ADR-0092): full after a clear or overcast night,
     * less in a dry spell or a heat wave, whose air holds less water, none in rain or snow.
     * Since M5-02d dry and hot mornings have dew too, so the water does not run out in a dry
     * week (estimates).
     */
    strength: { clear: 1, overcast: 1, drought: 0.7, heat: 0.5 },
    /**
     * Water an ant outside drinks from the grass in a garden hour of full dew (mg): about two
     * thirds of a crop (a 1 mg worker holds about 0.6 mg of water; estimate). 0.3 before M5-02d.
     */
    mgPerAntHour: 0.4,
  },
  /** How long a worker dozes in the nest at night or in the midday rest (ms, motion time). */
  dozeMs: [60_000, 180_000],
  /**
   * The debug panel's times of day (minutes): dawn at sunrise, morning this long after it, noon
   * halfway between sunrise and sunset, dusk at sunset, and midnight.
   */
  debug: { morningAfterSunriseMin: 150 },
} as const;
