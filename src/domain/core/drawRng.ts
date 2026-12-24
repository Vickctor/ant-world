import { FNV_START, fnvWord, mix32 } from './hash';
import { SeededRng } from './SeededRng';

/**
 * The stream of draw `n` (a slot of the wall time, a day, a visit's id) of the kind `salt`: it
 * depends on nothing else, so the same is drawn live and away (docs/ARCHITECTURE.md).
 */
export function drawRng(salt: number, seed: number, n: number): SeededRng {
  return new SeededRng(mix32(fnvWord(fnvWord(FNV_START ^ salt, seed), n)));
}
