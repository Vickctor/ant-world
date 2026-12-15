/**
 * Splits `total` whole workers by `weights[0 … n)` into `out` (M1-08, ADR-0026; M2-07f,
 * ADR-0046): each gets the whole part of its share, and the workers left over go to the
 * largest remainders (the earlier on a tie). A weight of 0 gets none. A weight above 0 gets at
 * least one while another has two or more to give, from the largest: with few workers, a
 * small share would round to none, and the player reads that as the work not being done.
 * In integers, so it is exact; `remainder` is scratch of at least `n`. Allocates nothing.
 */
export function apportion(
  total: number,
  weights: ArrayLike<number>,
  n: number,
  out: Int32Array,
  remainder: Int32Array,
): void {
  let sum = 0;
  for (let k = 0; k < n; k++) sum += weights[k] ?? 0;
  if (sum <= 0 || total <= 0) {
    out.fill(0, 0, n);
    return;
  }
  let given = 0;
  for (let k = 0; k < n; k++) {
    const exact = total * (weights[k] ?? 0);
    out[k] = Math.floor(exact / sum);
    remainder[k] = exact % sum;
    given += out[k] ?? 0;
  }
  for (let left = total - given; left > 0; left--) {
    const best = largestRemainder(remainder, n);
    if (best < 0) break;
    out[best] = (out[best] ?? 0) + 1;
    remainder[best] = -1;
  }
  leaveNoneOut(weights, n, out);
}

function largestRemainder(remainder: Int32Array, n: number): number {
  let best = -1;
  for (let k = 0; k < n; k++) {
    const r = remainder[k] ?? -1;
    if (r > 0 && (best < 0 || r > (remainder[best] ?? -1))) best = k;
  }
  return best;
}

/** Moves one worker to every kind with a weight but none, from the largest of two or more. */
function leaveNoneOut(weights: ArrayLike<number>, n: number, out: Int32Array): void {
  for (let k = 0; k < n; k++) {
    if ((weights[k] ?? 0) === 0 || (out[k] ?? 0) > 0) continue;
    const donor = largestOf(out, n);
    if (donor < 0 || (out[donor] ?? 0) < 2) return;
    out[donor] = (out[donor] ?? 0) - 1;
    out[k] = 1;
  }
}

/** The kind with the most in `out` (the earlier on a tie); -1 for none. */
function largestOf(out: Int32Array, n: number): number {
  let best = -1;
  for (let k = 0; k < n; k++) {
    if (best < 0 || (out[k] ?? 0) > (out[best] ?? 0)) best = k;
  }
  return best;
}
