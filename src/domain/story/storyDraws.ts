import type { Colony } from '../colony/Colony';

/** A colony that must not have a second trouble at a time: small, or in want. */
export function isWeak(colony: Colony, weakWorkers: number): boolean {
  return colony.workers < weakWorkers || colony.hardship.days.some((lack) => lack > 0);
}
