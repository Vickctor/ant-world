/** The weather in a food slot (M1-09): rain brings drops instead of food, and after it insects. */
export interface SlotWeather {
  readonly raining: boolean;
  readonly afterRain: boolean;
}

export const DRY_SLOT: SlotWeather = { raining: false, afterRain: false };

/** Food ids: a slot's index times this, so a slot can bring more than one piece. */
export const FOOD_IDS_PER_SLOT = 8;

/**
 * A slot's ids (ADR-0023): the clearing's piece, the forest's, a fruit, the 20 m forest's, then a
 * rare material (M5-05a), then the chosen foraging area's (MJ-01) and
 * its fruit for a big colony (M8-05); rain's drops and puddle take
 * the last ones, in the slots of rain, when nothing else comes.
 */
export const SLOT_IDS = {
  clearing: 0,
  forest: 1,
  fruit: 2,
  far: 3,
  material: 4,
  chosen: 5,
  chosenFruit: 6,
} as const;
