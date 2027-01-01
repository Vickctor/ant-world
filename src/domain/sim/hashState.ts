import { StateHasher } from '../core/StateHasher';
import type { SimState } from './SimState';
import type { SystemScheduler } from './SystemScheduler';

/** Fingerprint of the whole model state; equal runs give equal hashes. */
export function hashState(state: SimState, scheduler: SystemScheduler): number {
  const hasher = new StateHasher()
    .uint32(state.config.seed)
    .string(state.config.difficulty)
    .string(state.config.colonyName)
    .add(state.clock)
    .add(state.time)
    .add(state.rng)
    .add(scheduler)
    .add(state.chronicle);
  if (state.nest) {
    hasher.add(state.nest);
  }
  if (state.colony) {
    hasher.add(state.colony);
  }
  if (state.food) {
    hasher.add(state.food);
  }
  if (state.aphids) {
    hasher.add(state.aphids);
  }
  if (state.labor) {
    hasher.add(state.labor);
  }
  if (state.shares) {
    hasher.add(state.shares);
  }
  // Only a running shift: a game where no note was answered hashes as before (M2-06b).
  if (state.temporary?.hashed) {
    hasher.add(state.temporary);
  }
  // Only an entrance that is not as a new game's: one never sealed hashes as before (MS-07).
  if (state.temporary?.seal.stirred) {
    hasher.add(state.temporary.seal);
  }
  // Only a rescue under way (MS-07b).
  if (state.temporary?.rescue) {
    hasher.add(state.temporary.rescue);
  }
  if (state.marks) {
    hasher.add(state.marks);
  }
  hashOrders(hasher, state);
  hashPrey(hasher, state);
  hashDigging(hasher, state);
  hashSeason(hasher, state);
  hashSky(hasher, state);
  if (state.moisture) {
    hasher.add(state.moisture);
  }
  for (const part of [state.day, state.progress, state.observations, state.missions]) {
    if (part) hasher.add(part);
  }
  if (state.sightings?.made.length) hasher.add(state.sightings);
  return hasher.digest();
}

/** The weather; the storyteller, the web spider and the special areas once there is something. */
function hashSky(
  hasher: StateHasher,
  { weather, story, flight, webs, wilds, birds, ambushes, ladybirds, works }: SimState,
): void {
  if (weather) hasher.add(weather);
  if (story && story.nextDay !== null) hasher.add(story);
  if (flight?.stirred) hasher.add(flight);
  if (webs && (webs.nextDay !== null || webs.web)) hasher.add(webs);
  if (wilds?.known) hasher.add(wilds);
  if (birds?.stirred) hasher.add(birds);
  if (ambushes?.stirred) hasher.add(ambushes);
  if (ladybirds?.stirred) hasher.add(ladybirds);
  if (works?.stirred) hasher.add(works);
}

/** The debug panel's date shift (M4-01), only where there is one: a game without hashes as before. */
function hashSeason(hasher: StateHasher, { season, year }: SimState): void {
  if (year) hasher.add(year);
  if (season && season.shiftDays !== 0) hasher.add(season);
}

/** The squads and the trails, only where there are any: a game without hashes as before. */
function hashOrders(hasher: StateHasher, { squads, trails, grounds }: SimState): void {
  if (grounds) hasher.add(grounds);
  if (squads && squads.list.length + squads.resting > 0) hasher.add(squads);
  const guards = squads?.guards;
  if (guards && guards.posts.length + guards.called > 0) hasher.add(guards);
  if (trails && trails.list.length > 0) hasher.add(trails);
}

/**
 * The insects, once the garden has been looked at: older saves hash as before (MS-08); and what
 * the colony has seen of them and the garden (MS-04).
 */
function hashPrey(hasher: StateHasher, state: SimState): void {
  if (state.prey && state.prey.lastSlot !== null) hasher.add(state.prey);
  if (state.sight) hasher.add(state.sight);
}

/** The digging, the dug chambers and the mound, where the game has them (M3-01 … M3-02). */
function hashDigging(hasher: StateHasher, state: SimState): void {
  if (state.digging) hasher.add(state.digging);
  if (state.zones) hasher.add(state.zones);
  if (state.mound) hasher.add(state.mound);
}
