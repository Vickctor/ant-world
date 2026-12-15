import { WORK_INDEX, WORK_KINDS, type WorkKind } from '../labor/WorkKind';
import { SHARE_TOTAL, WorkShares } from '../labor/WorkShares';
import type { SimState } from '../sim/SimState';
import type { ShiftEffect, ShiftRules } from './NoteOption';
import type { SavedShift } from './TemporaryDirectives';

/**
 * How the colony works now (M2-06b, ADR-0039): the player's directives, as a decision note's
 * shift moves them while it lasts. The live and the time-away labour both look through it,
 * so a shift does the same in both. A shift holds until its `untilMs` (garden time) even
 * before the rule has ended it. The moved split is worked out again only when the player's
 * split or the shift changes; allocates nothing otherwise.
 */
export class DirectiveLens {
  readonly #rules: ShiftRules;
  readonly #table: Record<WorkKind, number> = { forage: 0, tend: 0, clean: 0 };
  readonly #remainder = new Float64Array(WORK_KINDS.length);
  #moved: WorkShares | null = null;
  #base: WorkShares | null = null;
  #baseVersion = -1;
  #shift: SavedShift | null = null;

  constructor(rules: ShiftRules) {
    this.#rules = rules;
  }

  /** The shift that holds now, if any. */
  active(state: SimState): SavedShift | null {
    const shift = state.temporary?.shift ?? null;
    return shift !== null && state.clock.worldMs < shift.untilMs ? shift : null;
  }

  /** The split of the outside work to keep to now; null where there are no directives. */
  shares(state: SimState): WorkShares | null {
    const base = state.shares;
    const shift = this.active(state);
    if (!base || !shift) return base;
    const effect = this.#rules.effects[shift.option];
    if (!effect.raise && !effect.pause) return base;
    if (base !== this.#base || base.version !== this.#baseVersion || shift !== this.#shift) {
      this.#move(base, effect);
      this.#base = base;
      this.#baseVersion = base.version;
      this.#shift = shift;
    }
    return this.#moved;
  }

  /** Whether the resting reserve goes out too. */
  rally(state: SimState): boolean {
    const shift = this.active(state);
    return shift !== null && this.#rules.effects[shift.option].rally;
  }

  /** Whether everyone stays in. */
  stayIn(state: SimState): boolean {
    const shift = this.active(state);
    return shift !== null && this.#rules.effects[shift.option].stayIn;
  }

  #move(base: WorkShares, effect: ShiftEffect): void {
    const table = this.#table;
    for (const kind of WORK_KINDS) table[kind] = base.of(kind);
    if (effect.raise) raise(table, effect.raise, this.#rules.atLeastPercent, this.#remainder);
    if (effect.pause) {
      table[effect.pause.into] += table[effect.pause.kind];
      table[effect.pause.kind] = 0;
    }
    if (this.#moved) this.#moved.set(table);
    else this.#moved = new WorkShares(table);
  }
}

/**
 * Raises `kind` to at least `atLeast` percent; the others share what is left in proportion to
 * their own shares, in whole percent (the largest remainders get the leftover, the earlier
 * kind on a tie), so the table still adds up to 100.
 */
export function raise(
  table: Record<WorkKind, number>,
  kind: WorkKind,
  atLeast: number,
  remainder: Float64Array,
): void {
  const own = table[kind];
  if (own >= atLeast) return;
  const others = SHARE_TOTAL - own;
  const left = SHARE_TOTAL - atLeast;
  let given = atLeast;
  for (const other of WORK_KINDS) {
    if (other === kind) continue;
    const exact = (table[other] * left) / others;
    table[other] = Math.floor(exact);
    remainder[WORK_INDEX[other]] = exact - table[other];
    given += table[other];
  }
  table[kind] = atLeast;
  for (let spare = SHARE_TOTAL - given; spare > 0; spare--) {
    const best = largestRemainder(kind, remainder);
    if (best === null) {
      table[kind] += spare;
      return;
    }
    table[best] += 1;
    remainder[WORK_INDEX[best]] = -1;
  }
}

/** The other work with the largest remainder still to round up (the earlier on a tie). */
function largestRemainder(kind: WorkKind, remainder: Float64Array): WorkKind | null {
  let best: WorkKind | null = null;
  for (const other of WORK_KINDS) {
    if (other === kind) continue;
    const r = remainder[WORK_INDEX[other]] ?? -1;
    if (r > 0 && (best === null || r > (remainder[WORK_INDEX[best]] ?? -1))) best = other;
  }
  return best;
}
