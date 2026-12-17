import { ENTRANCE_BALANCE } from './entrance';

const MS_PER_HOUR = 3_600_000;

/**
 * The garden's weather (M1-09, ADR-0027): a Markov chain over the garden's hours, a mild
 * summer until the seasons come (M4). Every hour may change the weather; the rows say how
 * likely each change is.
 *
 * Over a long run this gives (the chain's own numbers, checked by a test):
 * - clear about 53 % of the hours, overcast about 26 %;
 * - rain about 2.6 %: a shower of two hours on average, on about a third of the days;
 * - a dry spell (about 20 hours) and a hot one (about 10 hours) about once a week each.
 */
export const WEATHER_BALANCE = {
  slotMs: MS_PER_HOUR,
  /** Hours of weather the model remembers: the moisture's and the food's backlog fit in it. */
  historySlots: 96,
  /** After a long absence only the latest hours are drawn; the chain starts afresh before them. */
  backlogSlots: 72,
  transitions: {
    clear: { clear: 0.924, overcast: 0.05, rain: 0.004, drought: 0.012, heat: 0.01 },
    overcast: { clear: 0.1, overcast: 0.858, rain: 0.04, drought: 0, heat: 0.002 },
    rain: { clear: 0.15, overcast: 0.35, rain: 0.5, drought: 0, heat: 0 },
    drought: { clear: 0.045, overcast: 0.005, rain: 0, drought: 0.95, heat: 0 },
    heat: { clear: 0.07, overcast: 0.025, rain: 0.005, drought: 0, heat: 0.9 },
  },
  /** Weather that keeps the ants in: the outside work stops, those outside go home. */
  shelter: ['rain'],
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
    evaporationPerHour: { clear: 0.05, overcast: 0.025, rain: 0, drought: 0.1, heat: 0.14 },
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
  useFactor: { clear: 1, overcast: 0.9, rain: 0.8, drought: 1.4, heat: 1.8 },
  /** Rain leaves drops on the ground: every ten-minute slot of rain, at most `perSlot`. */
  drops: { chance: 0.7, perSlot: 2 },
  /** In the hours after rain more dead insects lie about. */
  afterRain: { hours: 3, insectWeight: 3 },
  /** A soaked biscuit or apple slice spoils this long after the rain starts… */
  soaks: ['biscuit', 'apple'],
  soakHours: 0.5,
  /** …and a honeydew drop on the ground washes away. */
  washes: ['honeydew'],
  washHours: 0.25,
} as const;
