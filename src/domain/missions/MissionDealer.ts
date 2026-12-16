import type { Rng } from '../core/Rng';
import type { SimState } from '../sim/SimState';
import { MISSION_KINDS, type MissionDefinition, type MissionId } from './Mission';
import type { MissionLog } from './MissionLog';

/** The random stream the missions are dealt from. */
export const MISSION_STREAM = 'missions';

/**
 * Deals the missions (MS-22a, ADR-0068): an empty place gets one at random of its kind that the
 * colony can take on now, not the one last done there while there is another. Pure on the
 * model's state, its clock and the seeded stream, so a catch-up deals as the live game would.
 */
export class MissionDealer {
  readonly #book: readonly MissionDefinition[];
  /** Filled anew in every deal (no allocation on the tick's path). */
  readonly #candidates: MissionId[] = [];

  constructor(book: readonly MissionDefinition[]) {
    this.#book = book;
  }

  definition(id: MissionId): MissionDefinition {
    for (const entry of this.#book) if (entry.id === id) return entry;
    throw new RangeError(`No mission ${id} in the book`);
  }

  /** Fills every empty place whose time has come. */
  deal(state: SimState, log: MissionLog, rng: Rng): void {
    for (let slot = 0; slot < log.slots.length; slot++) {
      const place = log.slots[slot];
      if (!place || place.id !== null || place.fromMs > state.clock.worldMs) continue;
      const id = this.draw(state, log, slot, rng);
      if (id !== null) log.open(slot, id);
    }
  }

  /** Another mission for place `slot`, or null when there is none. */
  draw(state: SimState, log: MissionLog, slot: number, rng: Rng): MissionId | null {
    const count = this.#fill(state, log, slot);
    return count === 0 ? null : (this.#candidates[rng.int(count)] ?? null);
  }

  /** Whether a swap would find another (no draw, so no randomness used). */
  canSwap(state: SimState, log: MissionLog, slot: number): boolean {
    return this.#fill(state, log, slot) > 0;
  }

  #fill(state: SimState, log: MissionLog, slot: number): number {
    const candidates = this.#candidates;
    candidates.length = 0;
    const kind = MISSION_KINDS[slot];
    let last: MissionId | null = null;
    for (const { id } of log.recent) if (this.definition(id).kind === kind) last = id;
    let lastFits = false;
    for (const entry of this.#book) {
      if (entry.kind !== kind || entry.id === log.slots[slot]?.id) continue;
      if (!possible(entry, state)) continue;
      if (entry.id === last) lastFits = true;
      else candidates.push(entry.id);
    }
    if (candidates.length === 0 && lastFits && last) candidates.push(last);
    return candidates.length;
  }
}

/** Whether the colony can take `entry` on now. */
function possible({ needs }: MissionDefinition, state: SimState): boolean {
  if ((state.colony?.workers ?? 0) < needs.workers) return false;
  if (!needs.aphids) return true;
  for (const herd of state.aphids?.colonies ?? []) if (herd.known) return true;
  return false;
}
