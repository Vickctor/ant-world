import type { Hashable, StateHasher } from '../core/StateHasher';
import type { UpgradeId } from '../projects/Upgrade';

/** The forest's special areas (M7-07, M7-08, ADR-0131). New ones go last. */
export const WILD_IDS = ['rottenLog', 'sandSlope', 'mossHollow'] as const;
export type WildId = (typeof WILD_IDS)[number];

/** The upgrade that opens each area's passage. */
export const WILD_UPGRADES: Readonly<Record<WildId, UpgradeId>> = {
  rottenLog: 'logPassage',
  sandSlope: 'slopePassage',
  mossHollow: 'hollowPassage',
};

/** Where a special area lies (content/blueprints/wildPlaces.ts); the same in every game. */
export interface WildSite {
  readonly id: WildId;
  readonly x: number;
  readonly z: number;
  readonly radiusMm: number;
  /** Its way in, at the edge towards the nest: the scouts find it, and a trail must lead here. */
  readonly passage: { readonly x: number; readonly z: number };
  /** The ants' pace on its soil, a share of their pace on plain litter. */
  readonly pace: number;
}

/** One area as the save holds it (schema 60); times are the garden's (ms). */
export interface SavedWild {
  readonly id: WildId;
  /** When the ants came upon its passage, and when they opened it; null: not yet. */
  readonly foundAt: number | null;
  readonly openedAt: number | null;
  /** The last food slot it was asked about. */
  readonly foodSlot: number;
  /** From when an ant may be taken, how many were on garden day `day`, and in this absence. */
  readonly perilAt: number;
  readonly day: number;
  readonly lostToday: number;
  readonly lostAway: number;
}

const UNKNOWN = {
  ...{ foundAt: null, openedAt: null, foodSlot: 0 },
  ...{ perilAt: 0, day: 0, lostToday: 0, lostAway: 0 },
} as const;

/** What the colony knows and has made of the forest's special areas. */
export class Wilds implements Hashable {
  readonly #places = new Map<WildId, SavedWild>();

  constructor(saved: readonly SavedWild[] = []) {
    for (const id of WILD_IDS) this.#places.set(id, { id, ...UNKNOWN });
    for (const place of saved) this.#places.set(place.id, place);
  }

  of(id: WildId): SavedWild {
    return this.#places.get(id) ?? { id, ...UNKNOWN };
  }

  change(id: WildId, change: Partial<Omit<SavedWild, 'id'>>): void {
    this.#places.set(id, { ...this.of(id), ...change });
  }

  found(id: WildId): boolean {
    return this.of(id).foundAt !== null;
  }

  isOpen(id: WildId): boolean {
    return this.of(id).openedAt !== null;
  }

  data(): SavedWild[] {
    return [...this.#places.values()];
  }

  /** Whether any is known: before that a game hashes as one without them. */
  get known(): boolean {
    return WILD_IDS.some((id) => this.found(id));
  }

  hashInto(hasher: StateHasher): void {
    for (const place of this.#places.values()) {
      hasher.bool(place.foundAt !== null).bool(place.openedAt !== null);
      if (place.openedAt === null) continue;
      hasher.float64(place.foodSlot).float64(place.perilAt).float64(place.day);
      hasher.uint32(place.lostToday).uint32(place.lostAway);
    }
  }
}
