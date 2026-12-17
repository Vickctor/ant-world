import type { Hashable, StateHasher } from '../core/StateHasher';
import { MoistureField, type SavedMoistureField } from './MoistureField';

/** The soil's moisture as plain data, for the save (schema 8). */
export interface SavedMoisture {
  /** The last ten-minute slot worked through, null before the first. */
  readonly lastSlot: number | null;
  readonly surface: SavedMoistureField;
  readonly nest: SavedMoistureField;
  /** The snow on the ground (mm, schema 44). */
  readonly snowMm: number;
}

/**
 * The soil's moisture (M1-09, ADR-0027): the garden's ground and the nest slice, and how far
 * the garden's time has been worked through. The `ClimateSystem` moves it on.
 */
export class Moisture implements Hashable {
  readonly surface: MoistureField;
  readonly nest: MoistureField;
  #lastSlot: number | null;
  #snowMm: number;
  /** Grows with every change, for the views; not part of the state. */
  #version = 0;

  constructor(
    surface: MoistureField,
    nest: MoistureField,
    lastSlot: number | null = null,
    snowMm = 0,
  ) {
    this.surface = surface;
    this.nest = nest;
    this.#lastSlot = lastSlot;
    this.#snowMm = snowMm;
  }

  static restore(saved: SavedMoisture): Moisture {
    return new Moisture(
      MoistureField.restore(saved.surface),
      MoistureField.restore(saved.nest),
      saved.lastSlot,
      saved.snowMm,
    );
  }

  get lastSlot(): number | null {
    return this.#lastSlot;
  }

  /** The snow lying on the garden's ground (mm, M4-01b); the `ClimateSystem` moves it on. */
  get snowMm(): number {
    return this.#snowMm;
  }

  set snowMm(depth: number) {
    this.#snowMm = depth;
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
    return {
      lastSlot: this.#lastSlot,
      surface: this.surface.save(),
      nest: this.nest.save(),
      snowMm: this.#snowMm,
    };
  }

  hashInto(hasher: StateHasher): void {
    hasher
      .float64(this.#lastSlot ?? -1)
      .float64(this.#snowMm)
      .add(this.surface)
      .add(this.nest);
  }
}
