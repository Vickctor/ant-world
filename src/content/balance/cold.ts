import { COLONY_ROOM } from './colony';

/**
 * The cold (M4-02, ADR-0080): how the colony answers the temperature of its chambers and of
 * the air outside. Development and laying follow the species' thermal curve
 * (content/species); these are the rest.
 */
export const COLD_BALANCE = {
  /**
   * What the ants burn and how fast they age, by the temperature where they live: the summer
   * rate from `fullFromC` up, and below it falling by `q10` for every 10 °C less (insects:
   * Q10 ≈ 2–3), so a nest at 2 °C eats about a seventh of a summer's (estimate; Nielsen, Ants
   * of Northern Europe, 1972, for Lasius niger's winter).
   */
  appetite: { q10: 3, fullFromC: 20 },
  /**
   * How fast the ants move: at full pace from `fullC`, falling evenly to `slowestPace` at
   * `restC` and below (Lasius niger forages from about 10 °C, slowly below 15 °C; estimate).
   */
  activity: { restC: 3, fullC: 15, slowestPace: 0.3 },
  /**
   * The owner's choice: below this air temperature (°C) nobody goes out, and those outside walk
   * home. Milder than the real 10 °C, so autumn and spring keep more play.
   */
  outdoorStopBelowC: 5,
  /**
   * The eggs and pupae in a chamber colder than `chillBelowC` die, `lossPerDay` of them per
   * biological day, where the mode lets the cold kill them (realistic); larvae overwinter
   * (estimate).
   */
  brood: { chillBelowC: 5, lossPerDay: 0.08 },
  /**
   * The colony winters (M4-02b, ADR-0081) while its warmest chamber's season's soil is below
   * `belowC`: when the young stop growing and the queen stops laying (the species' 10 °C),
   * about early November to early April. Each wintering ant takes the nest's room per ant.
   */
  winter: { belowC: 10, mm3PerAnt: COLONY_ROOM.cavityMm3PerAnt },
  /**
   * The winter's directives (M10-02, estimates): behind a sealed entrance the wintering colony
   * burns `sealedSaving` less, the warmth kept in; in the autumn and winter the surplus keeps
   * `keepFactor` times as much food back for it.
   */
  stores: { sealedSaving: 0.1, keepFactor: 2 },
} as const;
