import { RuledShares } from '../colonyRules/RuledShares';
import { OUTSIDE_KINDS, SHARE_KINDS, type ShareKind, type WorkKind } from '../labor/WorkKind';
import { WorkShares } from '../labor/WorkShares';
import type { SimState } from '../sim/SimState';
import type { ShiftEffect, ShiftRules } from './NoteOption';
import type { SavedShift } from './TemporaryDirectives';

/** What of the player's keeps everyone in (M10-12). */
export type OrderCause = 'alarm' | 'sealed' | 'rule' | 'note';

/**
 * How the colony works now (M2-06b, ADR-0039): the player's directives, as a decision note's
 * shift moves them while it lasts. The live and the time-away labour both look through it,
 * so a shift does the same in both. A shift holds until its `untilMs` (garden time) even
 * before the rule has ended it. The moved split is worked out again only when the player's
 * split or the shift changes; allocates nothing otherwise.
 */
export class DirectiveLens {
  readonly #rules: ShiftRules;
  readonly #table: Record<ShareKind, number> = {
    forage: 0,
    tend: 0,
    clean: 0,
    dig: 0,
    scout: 0,
    guard: 0,
    nurse: 0,
    reserve: 0,
  };
  readonly #remainder = new Float64Array(SHARE_KINDS.length);
  #moved: WorkShares | null = null;
  #base: WorkShares | null = null;
  #baseVersion = -1;
  #shift: SavedShift | null = null;
  readonly #ruled = new RuledShares();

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
    const shifted = this.#shifted(state);
    return shifted && this.#ruled.apply(state, shifted);
  }

  /** The player's split as a note's shift moves it. */
  #shifted(state: SimState): WorkShares | null {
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

  /** Whether everyone stays in: the player's alarm (MS-11), the entrance sealed (MS-07), a rule or a note's answer. */
  stayIn(state: SimState): boolean {
    return this.stayInCause(state) !== null;
  }

  /** Which of the player's orders keeps everyone in, if one does (M10-12). */
  stayInCause(state: SimState): OrderCause | null {
    if (state.clock.worldMs < (state.temporary?.alarmUntil ?? 0)) return 'alarm';
    if (state.temporary?.seal.keepsIn) return 'sealed';
    if (state.temporary?.rules.stayIn) return 'rule';
    const shift = this.active(state);
    return shift !== null && this.#rules.effects[shift.option].stayIn ? 'note' : null;
  }

  #move(base: WorkShares, effect: ShiftEffect): void {
    const table = this.#table;
    for (const kind of SHARE_KINDS) table[kind] = base.of(kind);
    if (effect.raise) raise(table, effect.raise, this.#rules.atLeastPercent, this.#remainder);
    if (effect.pause) {
      table[effect.pause.into] += table[effect.pause.kind];
      table[effect.pause.kind] = 0;
    }
    if (this.#moved) this.#moved.set(table);
    else this.#moved = new WorkShares(table);
    this.#moved.eatLike(base);
  }
}

/**
 * Raises `kind` to at least `atLeast` percent of the outside workers' shares (the works and
 * scouting; M2-07f); the other outside kinds share what is left of them in proportion to their
 * own, in whole percent (the largest remainders get the leftover, the earlier kind on a tie).
 * Nursing and the reserve keep theirs, so the table still adds up to 100.
 */
export function raise(
  table: Record<ShareKind, number>,
  kind: WorkKind,
  atLeast: number,
  remainder: Float64Array,
): void {
  let outside = 0;
  for (let k = 0; k < OUTSIDE_KINDS; k++) outside += table[SHARE_KINDS[k] ?? 'forage'];
  const own = table[kind];
  const target = Math.min(outside, Math.ceil((outside * atLeast) / 100 - 1e-9));
  if (own >= target) return;
  const others = outside - own;
  const left = outside - target;
  let given = target;
  for (let k = 0; k < OUTSIDE_KINDS; k++) {
    const other = SHARE_KINDS[k] ?? 'forage';
    remainder[k] = -1;
    if (other === kind) continue;
    const exact = others > 0 ? (table[other] * left) / others : 0;
    table[other] = Math.floor(exact);
    remainder[k] = exact - table[other];
    given += table[other];
  }
  table[kind] = target;
  for (let spare = outside - given; spare > 0; spare--) {
    const best = largestRemainder(remainder);
    if (best < 0) {
      table[kind] += spare;
      return;
    }
    const other = SHARE_KINDS[best] ?? 'forage';
    table[other] += 1;
    remainder[best] = -1;
  }
}

/** The outside kind with the largest remainder still to round up (the earlier on a tie). */
function largestRemainder(remainder: Float64Array): number {
  let best = -1;
  for (let k = 0; k < OUTSIDE_KINDS; k++) {
    const r = remainder[k] ?? -1;
    if (r > 0 && (best < 0 || r > (remainder[best] ?? -1))) best = k;
  }
  return best;
}
