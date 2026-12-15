import { SHARE_KINDS, type ShareKind } from '@domain/labor/WorkKind';
import { SHARE_TOTAL, type ShareTable } from '@domain/labor/WorkShares';

/**
 * Moves work `kind` to `percent` (whole, clamped to 0…100) and the other works the opposite
 * way, each in proportion to its share now, so the table stays at 100: the sliders move
 * together. When the others are all at 0, they share the rest evenly. Whole percent, the
 * leftover to the largest remainders (the earlier kind on a tie).
 */
export function rebalanceShares(current: ShareTable, kind: ShareKind, percent: number): ShareTable {
  const target = Math.max(0, Math.min(SHARE_TOTAL, Math.round(percent)));
  const others = SHARE_KINDS.filter((k) => k !== kind);
  const rest = SHARE_TOTAL - target;
  const othersNow = others.reduce((sum, k) => sum + current[k], 0);
  const exact = others.map((k) =>
    othersNow > 0 ? (rest * current[k]) / othersNow : rest / others.length,
  );
  const whole = exact.map(Math.floor);
  let left = rest - whole.reduce((sum, v) => sum + v, 0);
  const order = exact
    .map((value, k) => ({ k, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder || a.k - b.k);
  for (const { k } of order) {
    if (left <= 0) break;
    whole[k] = (whole[k] ?? 0) + 1;
    left--;
  }
  const table: Record<string, number> = { [kind]: target };
  others.forEach((k, n) => {
    table[k] = whole[n] ?? 0;
  });
  return table as ShareTable;
}
