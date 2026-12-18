import { ENTRANCE_BALANCE } from './entrance';

const MS_PER_HOUR = 3_600_000;

/**
 * The garden's weather (M1-09, ADR-0027): a Markov chain over the garden's hours, with its own
 * chances in each season since M4-01. Every hour may change the weather; the rows say how
 * likely each change is.
 *
 * Over a long summer this gives (the chain's own numbers, checked by a test):
 * - clear about half of the hours, overcast about a quarter;
 * - rain about 5 %: a shower of two hours on average, on about three days in five (one in
 *   three before M5-02d, ADR-0092: the owner asked for a little more rain, so water is not
 *   always short);
 * - a dry spell (about 17 hours) and a hot one (about 10 hours) about once a week each.
 */
export const WEATHER_BALANCE = {
  slotMs: MS_PER_HOUR,
  /** Hours of weather the model remembers: the moisture's and the food's backlog fit in it. */
  historySlots: 96,
  /** After a long absence only the latest hours are drawn; the chain starts afresh before them. */
  backlogSlots: 72,
  /**
   * The chances by season (M4-01, ADR-0078). Summer is the garden's weather from before the
   * seasons. Spring and autumn are cooler and wetter, without heat: rain about twice as often,
   * more overcast hours. Winter is mostly overcast; it snows on about one day in three (in
   * Budapest about 30 snowy days a winter), a fall of about four hours, and it rarely rains. Every season has a row for every kind, because the weather may cross into the next
   * season (snow on the last night of winter clears in spring).
   */
  transitions: {
    spring: {
      clear: { clear: 0.894, overcast: 0.08, rain: 0.018, drought: 0.008, heat: 0, snow: 0 },
      overcast: { clear: 0.1, overcast: 0.8, rain: 0.1, drought: 0, heat: 0, snow: 0 },
      rain: { clear: 0.12, overcast: 0.33, rain: 0.55, drought: 0, heat: 0, snow: 0 },
      drought: { clear: 0.06, overcast: 0.01, rain: 0, drought: 0.93, heat: 0, snow: 0 },
      heat: { clear: 0.2, overcast: 0.05, rain: 0, drought: 0, heat: 0.75, snow: 0 },
      snow: { clear: 0.2, overcast: 0.6, rain: 0.2, drought: 0, heat: 0, snow: 0 },
    },
    summer: {
      clear: { clear: 0.918, overcast: 0.05, rain: 0.01, drought: 0.012, heat: 0.01, snow: 0 },
      overcast: { clear: 0.1, overcast: 0.823, rain: 0.075, drought: 0, heat: 0.002, snow: 0 },
      rain: { clear: 0.15, overcast: 0.35, rain: 0.5, drought: 0, heat: 0, snow: 0 },
      drought: { clear: 0.055, overcast: 0.005, rain: 0, drought: 0.94, heat: 0, snow: 0 },
      heat: { clear: 0.07, overcast: 0.02, rain: 0.01, drought: 0, heat: 0.9, snow: 0 },
      snow: { clear: 0.3, overcast: 0.7, rain: 0, drought: 0, heat: 0, snow: 0 },
    },
    autumn: {
      clear: { clear: 0.874, overcast: 0.1, rain: 0.02, drought: 0.006, heat: 0, snow: 0 },
      overcast: { clear: 0.08, overcast: 0.82, rain: 0.1, drought: 0, heat: 0, snow: 0 },
      rain: { clear: 0.1, overcast: 0.35, rain: 0.55, drought: 0, heat: 0, snow: 0 },
      drought: { clear: 0.06, overcast: 0.01, rain: 0, drought: 0.93, heat: 0, snow: 0 },
      heat: { clear: 0.2, overcast: 0.05, rain: 0, drought: 0, heat: 0.75, snow: 0 },
      snow: { clear: 0.2, overcast: 0.6, rain: 0.2, drought: 0, heat: 0, snow: 0 },
    },
    winter: {
      clear: { clear: 0.89, overcast: 0.1, rain: 0.004, drought: 0, heat: 0, snow: 0.006 },
      overcast: { clear: 0.07, overcast: 0.895, rain: 0.02, drought: 0, heat: 0, snow: 0.015 },
      rain: { clear: 0.1, overcast: 0.4, rain: 0.45, drought: 0, heat: 0, snow: 0.05 },
      drought: { clear: 0.2, overcast: 0.3, rain: 0, drought: 0.5, heat: 0, snow: 0 },
      heat: { clear: 0.3, overcast: 0.2, rain: 0, drought: 0, heat: 0.5, snow: 0 },
      snow: { clear: 0.05, overcast: 0.19, rain: 0.01, drought: 0, heat: 0, snow: 0.75 },
    },
  },
  /** Weather that keeps the ants in: the outside work stops, those outside go home. */
  shelter: ['rain', 'snow'],
  /** Hours the HUD looks ahead. */
  forecastHours: 6,
} as const;

/**
 * The soil's moisture (M1-09, ADR-0027), 0 (dust dry) … 1 (soaked), in two coarse fields:
 * the garden's ground and the nest slice. Both step in ten-minute slots of the garden's time,
 * each with the weather of its hour, so live play and a long step end the same.
 */
export const MOISTURE_BALANCE = {
  slotMs: 10 * 60_000,
  /** After a long absence only the latest three days are worked through. */
  backlogSlots: 432,
  surface: {
    cellMm: 20,
    start: 0.35,
    /** Rain soaks the open ground at this rate (per hour, towards 1). */
    rainPerHour: 1.2,
    /** The ground dries at this rate (per hour, towards 0) in each weather. */
    evaporationPerHour: {
      clear: 0.05,
      overcast: 0.025,
      rain: 0,
      drought: 0.1,
      heat: 0.14,
      snow: 0,
    },
    /**
     * Shelter, 0 (open) … 1: what keeps rain off a cell, and slows its drying by
     * `shelterSlowsDrying` of its share. Stones and fallen leaves cover the ground; grass shades it.
     */
    shelter: { stone: 0.9, leaf: 0.6, lawn: 0.35 },
    shelterSlowsDrying: 0.6,
  },
  nest: {
    /** A cell is this many voxels square (10 mm with 2 mm voxels). */
    cellVoxels: 5,
    start: 0.4,
    /** The top row draws water from the ground above at this rate (per hour). */
    infiltrationPerHour: 1.5,
    /** Water above this drains down a row at `percolationPerHour`. */
    fieldCapacity: 0.45,
    percolationPerHour: 1.2,
    /** Exchange with each neighbour (per hour); stable while 4 × this × slot hours < 1. */
    diffusionPerHour: 0.5,
    /** The bottom row keeps to the deep soil's moisture. */
    deep: { value: 0.38, perHour: 0.05 },
    /** The top row dries a little with the ground (share of the ground's drying). */
    topDrying: 0.8,
  },
  /** Rain running in at the open entrance (MS-07, ADR-0073). */
  inflow: ENTRANCE_BALANCE.inflow,
  /**
   * The snow on the ground (M4-01b, ADR-0079): a four-hour fall leaves about 3 cm, which melts
   * in a day or two of thaw. Its water soaking in comes with M10-03.
   */
  snow: {
    fallMmPerHour: 8,
    meltMmPerDegreeHour: 1.2,
    rainMeltMmPerHour: 4,
    maxMm: 200,
    /** Deep snow: about half the pace, from 3 cm on (the ants wade and climb). */
    slowestPace: 0.45,
    slowestFromMm: 30,
  },
  /** How the colony feels the nest's moisture. */
  chambers: {
    /** Below `dry` the ants get no water from the soil; from `moist` on, all they may. */
    dry: 0.25,
    moist: 0.45,
  },
} as const;

/**
 * The colony's water (M1-09, ADR-0027). The ants drink from moist soil in the nest and bring
 * rain drops home in their crops; they lose water faster in dry and hot weather.
 */
export const WATER_BALANCE = {
  /** Soil water the colony takes in, at most, as a share of its daily use. */
  soilIntake: 1.5,
  /** Its daily use in each weather, against a clear day. */
  useFactor: { clear: 1, overcast: 0.9, rain: 0.8, drought: 1.4, heat: 1.8, snow: 0.8 },
  /** Rain leaves drops on the ground: every ten-minute slot of rain, at most `perSlot`. */
  drops: { chance: 0.7, perSlot: 2 },
  /**
   * And small puddles in the ground's hollows (M5-02d, ADR-0092): every slot of rain one with
   * this chance, about three in a two-hour shower. They take the slot's ids before the drops'.
   */
  puddles: { chance: 0.25 },
  /** In the hours after rain more dead insects lie about. */
  afterRain: { hours: 3, insectWeight: 3 },
  /** A soaked biscuit or apple slice spoils this long after the rain starts… */
  soaks: ['biscuit', 'apple'],
  soakHours: 0.5,
  /** …and a honeydew drop on the ground washes away. */
  washes: ['honeydew'],
  washHours: 0.25,
} as const;
