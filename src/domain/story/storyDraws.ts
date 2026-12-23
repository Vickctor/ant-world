import type { Colony } from '../colony/Colony';
import { FNV_START, fnvWord, mix32 } from '../core/hash';
import { SeededRng } from '../core/SeededRng';

/** The stream of garden day `day`'s draw `salt`: the same live and away. */
export function storyRng(salt: number, seed: number, day: number): SeededRng {
  return new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ salt, seed >>> 0), day >>> 0)));
}

/** A colony that must not have a second trouble at a time: small, or in want. */
export function isWeak(colony: Colony, weakWorkers: number): boolean {
  return colony.workers < weakWorkers || colony.hardship.days.some((lack) => lack > 0);
}
