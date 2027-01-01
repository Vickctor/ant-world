import { MS_PER_MINUTE } from '../core/units';
import type { StampGroup } from '../progress/Stamp';
import type { SimState } from '../sim/SimState';
import type { ChronicleCategory, ChronicleKind } from './ChronicleEntry';

/** What a line is about, besides its kind. */
export interface LineDetails {
  readonly antId?: number;
  readonly name?: string;
  readonly param?: string;
  readonly count?: number;
}

/** Which filter a stamp's line falls under. */
const STAMP_CATEGORY: Readonly<Record<StampGroup, ChronicleCategory>> = {
  brood: 'brood',
  size: 'colony',
  garden: 'garden',
  time: 'season',
  observer: 'colony',
};

const KIND_CATEGORY: Readonly<Record<Exclude<ChronicleKind, 'stamp'>, ChronicleCategory>> = {
  favourite: 'loss',
  leaderLost: 'loss',
  farewell: 'loss',
  queenWeakened: 'queen',
  queenRecovered: 'queen',
  queenRaised: 'queen',
  queenAgeing: 'queen',
  flight: 'colony',
  alatesGrown: 'brood',
  alatesGone: 'loss',
  famineBegan: 'food',
  famineEnded: 'food',
  bounty: 'food',
  feast: 'food',
  cloudburst: 'garden',
  huntLoss: 'loss',
  spider: 'garden',
  bird: 'garden',
  web: 'garden',
  antlion: 'garden',
  toad: 'garden',
  lizard: 'garden',
  wildFound: 'garden',
  wildOpened: 'garden',
  wildLoss: 'loss',
  hunt: 'food',
  peak: 'colony',
  winterBegan: 'season',
  winterEnded: 'season',
  rain: 'garden',
  drought: 'garden',
  heat: 'garden',
  snow: 'season',
  aphids: 'garden',
  aphidsEaten: 'loss',
  ladybirdDriven: 'garden',
  aphidsGone: 'loss',
};

/**
 * Writes the chronicle's lines (M2-07c, ADR-0043) with the garden's time of the step (to the
 * minute) and its garden day, which turns at the player's local midnight.
 */
export class ChronicleScribe {
  readonly #dayOf: (worldMs: number) => number;
  readonly #stampGroup: (id: string) => StampGroup;

  constructor(dayOf: (worldMs: number) => number, stampGroup: (id: string) => StampGroup) {
    this.#dayOf = dayOf;
    this.#stampGroup = stampGroup;
  }

  dayOf(worldMs: number): number {
    return this.#dayOf(worldMs);
  }

  /** Writes the line unless the garden day already tells of it: one feast of a kind a day. */
  writeOnce(state: SimState, kind: ChronicleKind, details: LineDetails = {}): void {
    const day = this.#dayOf(state.clock.worldMs);
    if (!state.chronicle.log.tells(day, kind, details.param ?? null))
      this.write(state, kind, details);
  }

  write(state: SimState, kind: ChronicleKind, details: LineDetails = {}): void {
    const worldMs = Math.floor(state.clock.worldMs / MS_PER_MINUTE) * MS_PER_MINUTE;
    const category =
      kind === 'stamp'
        ? STAMP_CATEGORY[this.#stampGroup(details.param ?? '')]
        : KIND_CATEGORY[kind];
    state.chronicle.log.add({
      kind,
      category,
      worldMs,
      day: this.#dayOf(worldMs),
      antId: details.antId ?? null,
      name: details.name ?? null,
      param: details.param ?? null,
      count: details.count ?? null,
    });
  }
}
