export const TASKS = [
  'nest',
  'scout',
  'haul',
  'tend',
  'clean',
  'nurse',
  'leave',
  'dig',
  'rally',
  'search',
  'trail',
  'guard',
] as const;
/**
 * What an ant works at (docs/ARCHITECTURE.md "NPC-hangyák"): inside, scouting, hauling a
 * piece of food home, tending a plant's aphids for honeydew (M1-07), carrying the nest's
 * waste and its dead out to the midden (M1-10, M2-03), or nursing the young and the queen
 * (M2-02). A very old ant of a game where nobody dies leaves the garden for good (M2-03). A
 * digger digs the places the player marked and carries the soil out (M3-01). An ant the player
 * in a squad is out with it, and hauls the food the squad was sent for (MS-05b).
 */
export type Task = (typeof TASKS)[number];
export const TASK_NEST = 0;
export const TASK_SCOUT = 1;
export const TASK_HAUL = 2;
export const TASK_TEND = 3;
export const TASK_CLEAN = 4;
export const TASK_NURSE = 5;
export const TASK_LEAVE = 6;
export const TASK_DIG = 7;
export const TASK_RALLY = 8;
/** A gatherer or tender with nothing to do looks round the nest (MS-04). */
export const TASK_SEARCH = 9;
/** A free ant lays the player's pheromone trail (MS-06). */
export const TASK_TRAIL = 10;
/** A guard stands at its post, or goes for the spider (MS-10). */
export const TASK_GUARD = 11;

/** Whether `task` brings news of food: a scout's, or a searching gatherer's (MS-04). */
export function looksForFood(task: number | undefined): boolean {
  return task === TASK_SCOUT || task === TASK_SEARCH;
}
