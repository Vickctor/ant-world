import type { Hashable, StateHasher } from '../core/StateHasher';

/**
 * The nest entrance (MS-07, ADR-0073): open; being closed (everyone is called in, then the
 * workers fill the hole with soil); sealed; or being dug open again.
 */
export const SEAL_PHASES = ['open', 'closing', 'sealed', 'opening'] as const;
export type SealPhase = (typeof SEAL_PHASES)[number];

/** The entrance as plain data (schema 39). Garden time (ms). */
export interface SavedSeal {
  readonly phase: SealPhase;
  /** When the phase began. */
  readonly sinceMs: number;
  /** While closing: when the filling began, everyone being in; null while they come in. */
  readonly fillFromMs: number | null;
}

export const OPEN_SEAL: SavedSeal = { phase: 'open', sinceMs: 0, fillFromMs: null };

/**
 * Whether the nest's entrance is open (MS-07). Part of the save and the hash; its rule
 * (`SealSystem`) moves it on, the same live and away.
 */
export class EntranceSeal implements Hashable {
  #phase: SealPhase;
  #sinceMs: number;
  #fillFromMs: number | null;

  constructor(saved: SavedSeal = OPEN_SEAL) {
    this.#phase = saved.phase;
    this.#sinceMs = saved.sinceMs;
    this.#fillFromMs = saved.fillFromMs;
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

  /** Whether the ants stay in: from the call to close until it is dug open again. */
  get keepsIn(): boolean {
    return this.#phase !== 'open';
  }

  /** Whether nothing gets through: neither rain water nor the spider. */
  get shut(): boolean {
    return this.#phase === 'sealed' || this.#phase === 'opening';
  }

  /** Into `phase` at garden time `atMs`. */
  enter(phase: SealPhase, atMs: number): void {
    this.#phase = phase;
    this.#sinceMs = atMs;
    this.#fillFromMs = null;
  }

  /** Everyone is in: the filling begins at `atMs`. */
  fillFrom(atMs: number): void {
    if (this.#phase === 'closing' && this.#fillFromMs === null) this.#fillFromMs = atMs;
  }

  data(): SavedSeal {
    return { phase: this.#phase, sinceMs: this.#sinceMs, fillFromMs: this.#fillFromMs };
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(SEAL_PHASES.indexOf(this.#phase)).float64(this.#sinceMs);
    hasher.float64(this.#fillFromMs ?? -1);
  }
}
