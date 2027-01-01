import { apportion } from './apportion';
import { SHARE_INDEX, SHARE_KINDS } from './WorkKind';

const DIG = SHARE_INDEX.dig;
const RESERVE = SHARE_INDEX.reserve;
const KINDS = SHARE_KINDS.length;

/**
 * Counts `workers` out by `ratio` into `out` (MS-01b): the largest remainders (`apportion`), the
 * diggers taken from the reserve's part, at least one. So the other works get the same whether
 * or not there is a place to dig, as before the workers were counted (M3-01).
 * `weights` and `remainder` are scratch. Allocates nothing.
 */
export function countOut(
  ratio: Readonly<Int32Array>,
  workers: number,
  out: Int32Array,
  weights: Int32Array,
  remainder: Int32Array,
): void {
  let sum = 0;
  for (let k = 0; k < KINDS; k++) sum += ratio[k] ?? 0;
  const dig = ratio[DIG] ?? 0;
  const reserve = ratio[RESERVE] ?? 0;
  weights.set(ratio);
  weights[RESERVE] = reserve + dig;
  weights[DIG] = 0;
  apportion(workers, weights, KINDS, out, remainder);
  const both = out[RESERVE] ?? 0;
  if (dig === 0 || both === 0) return;
  const diggers = reserve === 0 ? both : Math.max(1, Math.round((workers * dig) / sum));
  out[DIG] = Math.min(both, diggers);
  out[RESERVE] = both - (out[DIG] ?? 0);
}

/**
 * Brings `crew` (workers by share kind) to `workers` in all (MS-01b, ADR-0062).
 *
 * - **More workers:** each newcomer goes where the player's `ratio` is owed the most (the
 *   Sainte-Laguë divisors), the free ones included; a kind at 0 gets none. One at a time or
 *   many at once end the same, and nobody is moved who was already assigned.
 * - **Fewer:** the free ones make up for the lost first, then the group that has the most for its
 *   share of the `ratio` (ADR-0189), so a colony that shrinks keeps the player's split.
 *
 * In integers; allocates nothing.
 */
export function fitCrew(crew: Int32Array, ratio: Readonly<Int32Array>, workers: number): void {
  let total = 0;
  for (let k = 0; k < KINDS; k++) total += crew[k] ?? 0;
  for (; total < workers; total++) {
    const k = mostOwed(crew, ratio);
    crew[k] = (crew[k] ?? 0) + 1;
  }
  for (; total > workers; total--) {
    const k = (crew[RESERVE] ?? 0) > 0 ? RESERVE : leastOwed(crew, ratio);
    crew[k] = (crew[k] ?? 0) - 1;
  }
}

/** The kind with the largest `ratio / (2 × crew + 1)`, the earlier on a tie. */
function mostOwed(crew: Int32Array, ratio: Readonly<Int32Array>): number {
  let best = -1;
  for (let k = 0; k < KINDS; k++) {
    const share = ratio[k] ?? 0;
    if (share <= 0) continue;
    const bestShare = ratio[best] ?? 0;
    const owed = share * (2 * (crew[best] ?? 0) + 1);
    if (best < 0 || owed > bestShare * (2 * (crew[k] ?? 0) + 1)) best = k;
  }
  return best < 0 ? RESERVE : best;
}

/**
 * The kind with the most workers for its `ratio`, the largest `(2 × crew − 1) / ratio`, the
 * earlier on a tie: the newcomers' way back. One the ratio gives nothing goes first.
 */
function leastOwed(crew: Int32Array, ratio: Readonly<Int32Array>): number {
  let best = -1;
  for (let k = 0; k < KINDS; k++) {
    const many = 2 * (crew[k] ?? 0) - 1;
    if (many < 0) continue;
    const most = 2 * (crew[best] ?? 0) - 1;
    if (best < 0 || many * (ratio[best] ?? 0) > most * (ratio[k] ?? 0)) best = k;
  }
  return Math.max(0, best);
}
