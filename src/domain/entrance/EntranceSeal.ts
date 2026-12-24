import type { Hashable, StateHasher } from '../core/StateHasher';

/**
 * The nest entrance (MS-07, ADR-0073): open; being closed (everyone is called in, then the
 * workers fill the hole with soil); sealed; or being dug open again.
 */
export const SEAL_PHASES = ['open', 'closing', 'sealed', 'opening'] as const;
export type SealPhase = (typeof SEAL_PHASES)[number];

/** The entrance as plain data (schema 39; the self-closing upgrade's flags schema 40). */
export interface SavedSeal {
  readonly phase: SealPhase;
  /** When the phase began. Garden time (ms). */
  readonly sinceMs: number;
  /** While closing: when the filling began, everyone being in; null while they come in. */
  readonly fillFromMs: number | null;
  /** The colony closed it by itself (MS-07b): it opens it again when the danger is over. */
  readonly byColony: boolean;
  /** The player switched the self-closing upgrade off (MS-07b). */
  readonly autoOff: boolean;
  /** The player opened it while the danger lasted: the colony waits until it is over. */
  readonly heldOff: boolean;
  /** It was once sealed against rain: that opens the self-closing upgrade (MS-07b). */
  readonly rainSealed: boolean;
  /** Closed in the autumn or winter (M10-02, schema 62): it is dug open in the spring. */
  readonly forWinter: boolean;
}

export const OPEN_SEAL: SavedSeal = {
  phase: 'open',
  sinceMs: 0,
  fillFromMs: null,
  byColony: false,
  autoOff: false,
  heldOff: false,
  rainSealed: false,
  forWinter: false,
};

/**
 * Whether the nest's entrance is open (MS-07). Part of the save and the hash; its rules
 * (`SealSystem`, `AutoSealSystem`) move it on, the same live and away.
 */
export class EntranceSeal implements Hashable {
  #phase: SealPhase;
  #sinceMs: number;
  #fillFromMs: number | null;
  #byColony: boolean;
  /** The player's switch for the self-closing upgrade. */
  autoOff: boolean;
  /** The player opened it in a danger: the colony does not close it again until it is over. */
  heldOff: boolean;
  #rainSealed: boolean;
  /** Closed for the winter (M10-02): it is dug open when the spring comes. */
  forWinter: boolean;

  constructor(saved: SavedSeal = OPEN_SEAL) {
    this.#phase = saved.phase;
    this.#sinceMs = saved.sinceMs;
    this.#fillFromMs = saved.fillFromMs;
    this.#byColony = saved.byColony;
    this.autoOff = saved.autoOff;
    this.heldOff = saved.heldOff;
    this.#rainSealed = saved.rainSealed;
    this.forWinter = saved.forWinter;
  }

  get phase(): SealPhase {
    return this.#phase;
  }

  get sinceMs(): number {
    return this.#sinceMs;
  }

  get fillFromMs(): number | null {
    return this.#fillFromMs;
  }

  /** The colony closed it by itself, and opens it by itself (MS-07b). */
  get byColony(): boolean {
    return this.#byColony;
  }

  /** It has been sealed against rain once (MS-07b). */
  get rainSealed(): boolean {
    return this.#rainSealed;
  }

  /** Whether the ants stay in: from the call to close until it is dug open again. */
  get keepsIn(): boolean {
    return this.#phase !== 'open';
  }

  /** Whether nothing gets through: neither rain water nor the spider. */
  get shut(): boolean {
    return this.#phase === 'sealed' || this.#phase === 'opening';
  }

  /** Whether anything differs from a new game's open entrance: then it is hashed. */
  get stirred(): boolean {
    return this.keepsIn || this.autoOff || this.heldOff || this.#rainSealed || this.forWinter;
  }

  /** Into `phase` at garden time `atMs`; `byColony`: the colony's own doing (MS-07b). */
  enter(phase: SealPhase, atMs: number, byColony = false): void {
    this.#phase = phase;
    this.#sinceMs = atMs;
    this.#fillFromMs = null;
    this.#byColony = byColony;
  }

  /** Everyone is in: the filling begins at `atMs`. */
  fillFrom(atMs: number): void {
    if (this.#phase === 'closing' && this.#fillFromMs === null) this.#fillFromMs = atMs;
  }

  /** The player takes over what the colony closed: it keeps to the player's rules. */
  handOver(): void {
    this.#byColony = false;
  }

  /** It was sealed against rain: the self-closing upgrade opens (MS-07b). */
  markRainSealed(): void {
    this.#rainSealed = true;
  }

  data(): SavedSeal {
    return {
      phase: this.#phase,
      sinceMs: this.#sinceMs,
      fillFromMs: this.#fillFromMs,
      byColony: this.#byColony,
      autoOff: this.autoOff,
      heldOff: this.heldOff,
      rainSealed: this.#rainSealed,
      forWinter: this.forWinter,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(SEAL_PHASES.indexOf(this.#phase)).float64(this.#sinceMs);
    hasher.float64(this.#fillFromMs ?? -1);
    hasher.bool(this.#byColony).bool(this.autoOff).bool(this.heldOff).bool(this.#rainSealed);
    // Only when set (M10-02): older games hash as they did.
    if (this.forWinter) hasher.bool(true);
  }
}
