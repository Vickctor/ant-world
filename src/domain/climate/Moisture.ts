import type { Hashable, StateHasher } from '../core/StateHasher';
import { MoistureField, type SavedMoistureField } from './MoistureField';

/** The soil's moisture as plain data, for the save (schema 8). */
export interface SavedMoisture {
  /** The last ten-minute slot worked through, null before the first. */
  readonly lastSlot: number | null;
  readonly surface: SavedMoistureField;
  readonly nest: SavedMoistureField;
}

/**
 * The soil's moisture (M1-09, ADR-0027): the garden's ground and the nest slice, and how far
 * the garden's time has been worked through. The `ClimateSystem` moves it on.
 */
export class Moisture implements Hashable {
  readonly surface: MoistureField;
  readonly nest: MoistureField;
  #lastSlot: number | null;
  /** Grows with every change, for the views; not part of the state. */
  #version = 0;

  constructor(surface: MoistureField, nest: MoistureField, lastSlot: number | null = null) {
    this.surface = surface;
    this.nest = nest;
    this.#lastSlot = lastSlot;
  }

  static restore(saved: SavedMoisture): Moisture {
    return new Moisture(
      MoistureField.restore(saved.surface),
      MoistureField.restore(saved.nest),
      saved.lastSlot,
    );
  }

  get lastSlot(): number | null {
    return this.#lastSlot;
  }

  get version(): number {
    return this.#version;
  }

  /** Slots up to `slot` are worked through. */
  doneUpTo(slot: number): void {
    this.#lastSlot = slot;
    this.#version++;
  }

  save(): SavedMoisture {
    return { lastSlot: this.#lastSlot, surface: this.surface.save(), nest: this.nest.save() };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.#lastSlot ?? -1)
      .add(this.surface)
      .add(this.nest);
  }
}
