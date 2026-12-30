import type { BirdVisit } from '@domain/bird/BirdVisit';
import type { BirdVisits } from '@domain/bird/BirdVisits';
import type { GameClockView } from '@domain/time/GameClock';

/** The bird on the clearing (MV-01): all it does in this visit. */
export interface BirdInfo {
  readonly visit: BirdVisit;
  /** When the visit began, on the simulated clock (ms): the 3D view reads that every frame. */
  readonly beganAtSimMs: number;
}

export function birdInfo(birds: BirdVisits | undefined, clock: GameClockView): BirdInfo | null {
  const visit = birds?.at(clock.worldMs);
  if (!visit) return null;
  return { visit, beganAtSimMs: clock.simMs - (clock.worldMs - visit.arrivesAt) };
}
