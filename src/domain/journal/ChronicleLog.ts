import type { StateHasher } from '../core/StateHasher';
import { type ChronicleEntry, chroniclePriority } from './ChronicleEntry';

/** A garden day's lines that gave way to more important ones. */
export interface HiddenLines {
  readonly day: number;
  readonly count: number;
}

/**
 * The chronicle's lines in the order they happened (M2-07c, ADR-0043), at most `perDay` a
 * garden day: beyond that, the least important line of the day gives way (or the new one is
 * left out), and the day counts it among its hidden lines ("és még 3 esemény").
 */
export class ChronicleLog {
  readonly #entries: ChronicleEntry[];
  readonly #hidden: HiddenLines[];
  readonly #perDay: number;
  #version = 0;

  constructor(
    perDay: number,
    entries: readonly ChronicleEntry[] = [],
    hidden: readonly HiddenLines[] = [],
  ) {
    if (!Number.isInteger(perDay) || perDay < 1) throw new RangeError(`Bad lines a day: ${perDay}`);
    this.#perDay = perDay;
    this.#entries = entries.slice();
    this.#hidden = hidden.slice();
  }

  get entries(): readonly ChronicleEntry[] {
    return this.#entries;
  }

  get hidden(): readonly HiddenLines[] {
    return this.#hidden;
  }

  /** Grows with every change, for the port's cache. */
  get version(): number {
    return this.#version;
  }

  /** Whether garden day `day` already tells of `kind` (with `param`). */
  tells(day: number, kind: ChronicleEntry['kind'], param: string | null): boolean {
    for (let i = this.#entries.length - 1; i >= 0; i--) {
      const entry = this.#entries[i];
      if (!entry || entry.day !== day) return false;
      if (entry.kind === kind && entry.param === param) return true;
    }
    return false;
  }

  add(entry: ChronicleEntry): void {
    this.#version++;
    const entries = this.#entries;
    let first = entries.length;
    while (first > 0 && entries[first - 1]?.day === entry.day) first--;
    if (entries.length - first < this.#perDay) {
      entries.push(entry);
      return;
    }
    this.#hide(entry.day);
    // The day's least important line, the latest of them if several.
    let weakest = first;
    for (let i = first; i < entries.length; i++) {
      const at = entries[i];
      const weak = entries[weakest];
      if (at && weak && chroniclePriority(at.kind) >= chroniclePriority(weak.kind)) weakest = i;
    }
    const weak = entries[weakest];
    if (weak && chroniclePriority(entry.kind) < chroniclePriority(weak.kind)) {
      entries.splice(weakest, 1);
      entries.push(entry);
    }
  }

  #hide(day: number): void {
    const last = this.#hidden[this.#hidden.length - 1];
    if (last?.day === day) {
      this.#hidden[this.#hidden.length - 1] = { day, count: last.count + 1 };
    } else {
      this.#hidden.push({ day, count: 1 });
    }
  }

  hashInto(hasher: StateHasher): void {
    hasher.uint32(this.#entries.length);
    for (const entry of this.#entries) {
      hasher
        .string(entry.kind)
        .float64(entry.worldMs)
        .float64(entry.antId ?? -1)
        .string(entry.param ?? '')
        .float64(entry.count ?? -1);
    }
    // The garden days follow the player's calendar (ChronicleWatch.hashInto).
    hasher.uint32(this.#hidden.length);
    for (const day of this.#hidden) hasher.uint32(day.count);
  }
}
