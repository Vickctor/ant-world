import type { Migration } from './Migration';

type Raw = Record<string, unknown>;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null;

const WORKS = ['forage', 'tend', 'clean'] as const;
/**
 * The split a version 21 game moves to: the outside works keep their ratio within the part a
 * new game gives them (30%), and scouting, nursing and the reserve get a new game's shares.
 * Fixed here, not read from the balance: a migration does what it did when it was written.
 */
const WORKS_TOTAL = 30;
const REST = { scout: 5, nurse: 35, reserve: 30 } as const;

/**
 * Schema 22 (M2-07f, ADR-0046): the player splits the whole colony, not only the outside work.
 * The old three shares become six; a share above 0% keeps at least 1%.
 */
export const V21_TO_V22: Migration = {
  from: 21,
  to: 22,
  migrate(raw) {
    if (!isObject(raw) || !isObject(raw.directives)) return raw;
    const old = raw.directives.workShares;
    if (!isObject(old)) return raw;
    return { ...raw, directives: { ...raw.directives, workShares: { ...worksOf(old), ...REST } } };
  },
};

/** The old works' shares, scaled to `WORKS_TOTAL` by the largest remainders. */
function worksOf(old: Raw): Record<(typeof WORKS)[number], number> {
  const shares = WORKS.map((kind) => (typeof old[kind] === 'number' ? (old[kind] as number) : 0));
  const sum = shares.reduce((a, b) => a + b, 0) || 1;
  const exact = shares.map((share) => (share * WORKS_TOTAL) / sum);
  const whole = exact.map((value, k) =>
    (shares[k] ?? 0) > 0 ? Math.max(1, Math.floor(value)) : 0,
  );
  const left = giveRemainders(shares, exact, whole);
  takeBack(whole, left);
  return { forage: whole[0] ?? 0, tend: whole[1] ?? 0, clean: whole[2] ?? 0 };
}

/** Hands out what is left, largest remainder first; returns what is still left (< 0: too many). */
function giveRemainders(shares: number[], exact: number[], whole: number[]): number {
  let left = WORKS_TOTAL - whole.reduce((a, b) => a + b, 0);
  const order = exact
    .map((value, k) => ({ k, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.k - b.k);
  for (const { k } of order) {
    if (left <= 0) break;
    if ((shares[k] ?? 0) === 0) continue;
    whole[k] = (whole[k] ?? 0) + 1;
    left--;
  }
  return left;
}

/** The 1% floors went over the total: takes the excess back from the last share above 1. */
function takeBack(whole: number[], left: number): void {
  for (let k = whole.length - 1; left < 0 && k >= 0; k--) {
    if ((whole[k] ?? 0) > 1) {
      whole[k] = (whole[k] ?? 0) - 1;
      left++;
    }
  }
}
