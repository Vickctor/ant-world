/**
 * The seasons (M4-01, ADR-0078). Days of the year count from 0 (1 January), in a year of 365
 * days; the seasons are the meteorological ones: spring from March, summer from June, autumn
 * from September, winter from December.
 */
export const SEASON_BALANCE = {
  startDay: { spring: 59, summer: 151, autumn: 243, winter: 334 },
  /**
   * The garden year (ADR-0034, ADR-0060): a season lasts this many real days, so a year about
   * forty, and a new game starts on this day (1 June). The time of day stays the machine's.
   */
  gardenYear: { realDaysPerSeason: 10, startDay: 151 },
  /**
   * The air by the ground in a garden at 47.5° N (about Budapest): a daily mean of
   * `meanC` ± `yearSwingC` over the year, warmest around `warmestDay` (20 July), so about −0.5 °C
   * in January and 22.5 °C in July (HungaroMet 1991–2020 normals, rounded). Within a day it is
   * coldest at sunrise and warmest at `warmestSolarMin` (15:00 solar time); the day's range is
   * `dayRangeC.mean` ± `dayRangeC.yearSwing` (about 11 °C in summer, 6 °C in winter).
   */
  air: {
    meanC: 11,
    yearSwingC: 11.5,
    warmestDay: 200,
    warmestSolarMin: 900,
    dayRangeC: { mean: 8.5, yearSwing: 2.5 },
    /** What the weather does: a shift of the mean and a share of the day's range. */
    weather: {
      clear: { shiftC: 0, range: 1 },
      overcast: { shiftC: -1, range: 0.5 },
      rain: { shiftC: -2.5, range: 0.3 },
      drought: { shiftC: 2, range: 1.1 },
      heat: { shiftC: 6, range: 1.1 },
      snow: { shiftC: -2, range: 0.3 },
    },
    /** It only snows in the cold: the air of a snowy hour is at most this. */
    snowMaxC: 0.5,
  },
  /**
   * The soil (M4-02, ADR-0080): the air's waves, damped and late with depth (a closed formula,
   * docs/ADR-0013). Over the year the soil is `warmerC` warmer than the air and swings
   * `yearSwingShare` as much (the sun on bare soil in summer, the ground's heat in winter), so at
   * 7 cm about 23 °C in July and 1.5 °C in January. A wave of period P falls to 1/e at its
   * damping depth √(κP/π): about 2.5 m for the year's and 13 cm for the day's in a loam (κ ≈
   * 0.5 mm²/s); a weather's shift, lasting hours to days, reaches down as a wave twice as deep
   * as the day's (estimates; Hillel, Introduction to Environmental Soil Physics, 2004).
   */
  soil: {
    warmerC: 1.5,
    yearSwingShare: 0.95,
    yearDampingMm: 2500,
    dayDampingMm: 130,
    weatherDampingMm: 260,
  },
  /**
   * The nest's chambers by the weather before the seasons came (°C): a summer nest about 10 cm
   * down, a day's mean (M2-01). Only tests and the measurement scene, without a year, use it.
   */
  summerSoilC: { clear: 23, overcast: 21, rain: 19, drought: 25, heat: 28, snow: 17 },
} as const;
